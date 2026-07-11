#!/usr/bin/env node
import { App } from 'aws-cdk-lib';
import { CertificateStack } from '../lib/certificate-stack';
import { SiteStack } from '../lib/site-stack';
import { config } from '../lib/config';

const app = new App();

// Les lookups Route53 (HostedZone.fromLookup) exigent un compte explicite.
const account = config.account ?? process.env.CDK_DEFAULT_ACCOUNT;
if (!account) {
  throw new Error(
    [
      'Compte AWS introuvable pour les lookups Route53.',
      'Soit vos credentials ne sont pas actifs (vérifier : aws sts get-caller-identity,',
      "ou aws sso login, ou ajouter --profile <nom> à la commande cdk),",
      "soit fixez le compte explicitement : account: '123456789012' dans lib/config.ts,",
      'ou via la variable d’environnement CDK_ACCOUNT.',
    ].join('\n'),
  );
}

// Certificat en us-east-1 (exigence CloudFront), reste de l'infra en région locale.
// crossRegionReferences fait circuler l'ARN du certificat entre les deux stacks.
const certStack = new CertificateStack(app, 'JulienGuittardCertificate', {
  config,
  env: { account, region: 'us-east-1' },
  crossRegionReferences: true,
});

new SiteStack(app, 'JulienGuittardSite', {
  config,
  certificate: certStack.certificate,
  env: { account, region: config.region },
  crossRegionReferences: true,
});
