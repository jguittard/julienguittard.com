import { CfnOutput, Duration, RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib';
import * as acm from 'aws-cdk-lib/aws-certificatemanager';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as route53 from 'aws-cdk-lib/aws-route53';
import * as targets from 'aws-cdk-lib/aws-route53-targets';
import * as s3 from 'aws-cdk-lib/aws-s3';
import type { Construct } from 'constructs';
import * as path from 'node:path';
import { allHostnames, rootDomains, rootOf, type SiteConfig } from './config';

interface SiteStackProps extends StackProps {
  config: SiteConfig;
  certificate: acm.ICertificate;
}

export class SiteStack extends Stack {
  constructor(scope: Construct, id: string, props: SiteStackProps) {
    super(scope, id, props);
    const { config, certificate } = props;

    // ------------------------------------------------------------------
    // Bucket S3 privé — jamais exposé directement, seul CloudFront y accède
    // ------------------------------------------------------------------
    const bucket = new s3.Bucket(this, 'SiteBucket', {
      bucketName: `${config.domain}-site`,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      enforceSSL: true,
      encryption: s3.BucketEncryption.S3_MANAGED,
      removalPolicy: RemovalPolicy.RETAIN, // on ne supprime pas le site par accident
    });

    // ------------------------------------------------------------------
    // CloudFront Function (viewer-request) :
    //  1. 301 des domaines non canoniques vers le domaine canonique
    //  2. réécriture des URL propres vers index.html (/en/ -> /en/index.html)
    // ------------------------------------------------------------------
    const viewerRequestFn = new cloudfront.Function(this, 'ViewerRequestFn', {
      functionName: 'site-viewer-request',
      runtime: cloudfront.FunctionRuntime.JS_2_0,
      code: cloudfront.FunctionCode.fromFile({
        filePath: path.join(__dirname, '..', '..', 'cloudfront-viewer-request.js'),
      }),
      comment: 'Redirection domaine canonique + réécriture URL propres',
    });

    // ------------------------------------------------------------------
    // Distribution CloudFront (OAC créé automatiquement par le construct)
    // ------------------------------------------------------------------
    const distribution = new cloudfront.Distribution(this, 'Distribution', {
      comment: `Site statique ${config.domain}`,
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(bucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
        compress: true,
        functionAssociations: [
          {
            function: viewerRequestFn,
            eventType: cloudfront.FunctionEventType.VIEWER_REQUEST,
          },
        ],
      },
      domainNames: allHostnames(config),
      certificate,
      defaultRootObject: 'index.html',
      priceClass: cloudfront.PriceClass.PRICE_CLASS_100, // EU + Amérique du Nord
      httpVersion: cloudfront.HttpVersion.HTTP2_AND_3,
      minimumProtocolVersion: cloudfront.SecurityPolicyProtocol.TLS_V1_2_2021,
      errorResponses: [
        {
          // bucket privé + OAC (GetObject seul) : S3 renvoie 403 pour une clé absente
          httpStatus: 403,
          responseHttpStatus: 404,
          responsePagePath: '/404.html',
          ttl: Duration.minutes(5),
        },
        {
          // par robustesse si la policy évolue (s3:ListBucket => 404 natif)
          httpStatus: 404,
          responseHttpStatus: 404,
          responsePagePath: '/404.html',
          ttl: Duration.minutes(5),
        },
      ],
    });

    // ------------------------------------------------------------------
    // Route53 : alias A + AAAA pour chaque hostname, dans sa zone
    // ------------------------------------------------------------------
    const zones = new Map<string, route53.IHostedZone>(
      rootDomains(config).map((root) => [
        root,
        route53.HostedZone.fromLookup(this, `Zone-${root}`, { domainName: root }),
      ]),
    );

    const target = route53.RecordTarget.fromAlias(new targets.CloudFrontTarget(distribution));

    for (const hostname of allHostnames(config)) {
      const zone = zones.get(rootOf(hostname))!;
      const suffix = hostname.replace(/\./g, '-');
      new route53.ARecord(this, `A-${suffix}`, { zone, recordName: hostname, target });
      new route53.AaaaRecord(this, `AAAA-${suffix}`, { zone, recordName: hostname, target });
    }

    // ------------------------------------------------------------------
    // Rôle de déploiement GitHub Actions (OIDC — aucune clé longue durée)
    // ------------------------------------------------------------------
    if (config.enableGithubOidc) {
      const providerArn = `arn:aws:iam::${this.account}:oidc-provider/token.actions.githubusercontent.com`;

      const provider = config.createGithubOidcProvider
        ? new iam.OpenIdConnectProvider(this, 'GithubOidcProvider', {
            url: 'https://token.actions.githubusercontent.com',
            clientIds: ['sts.amazonaws.com'],
          })
        : iam.OpenIdConnectProvider.fromOpenIdConnectProviderArn(
            this,
            'GithubOidcProvider',
            providerArn,
          );

      const deployRole = new iam.Role(this, 'GithubDeployRole', {
        roleName: 'github-deploy-julienguittard-com',
        description: `Déploiement du site depuis GitHub Actions (${config.githubRepository})`,
        assumedBy: new iam.WebIdentityPrincipal(provider.openIdConnectProviderArn, {
          StringEquals: {
            'token.actions.githubusercontent.com:aud': 'sts.amazonaws.com',
          },
          StringLike: {
            // Restreint au repo, branche main uniquement
            'token.actions.githubusercontent.com:sub': `repo:${config.githubRepository}:ref:refs/heads/main`,
          },
        }),
        maxSessionDuration: Duration.hours(1),
      });

      bucket.grantReadWrite(deployRole);
      bucket.grantDelete(deployRole);
      deployRole.addToPolicy(
        new iam.PolicyStatement({
          actions: ['cloudfront:CreateInvalidation'],
          resources: [
            `arn:aws:cloudfront::${this.account}:distribution/${distribution.distributionId}`,
          ],
        }),
      );

      new CfnOutput(this, 'GithubDeployRoleArn', {
        value: deployRole.roleArn,
        description: 'Secret GitHub AWS_DEPLOY_ROLE_ARN',
      });
    }

    // ------------------------------------------------------------------
    // Sorties : à renseigner dans les secrets GitHub / variables de deploy.sh
    // ------------------------------------------------------------------
    new CfnOutput(this, 'BucketName', {
      value: bucket.bucketName,
      description: 'Secret GitHub S3_BUCKET / variable BUCKET',
    });
    new CfnOutput(this, 'DistributionId', {
      value: distribution.distributionId,
      description: 'Secret GitHub CLOUDFRONT_DISTRIBUTION_ID / variable DISTRIBUTION_ID',
    });
    new CfnOutput(this, 'DistributionDomain', {
      value: distribution.distributionDomainName,
      description: 'Domaine CloudFront (debug avant bascule DNS)',
    });
  }
}
