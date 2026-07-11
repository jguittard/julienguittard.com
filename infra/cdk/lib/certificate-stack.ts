import { Stack, type StackProps } from 'aws-cdk-lib';
import * as acm from 'aws-cdk-lib/aws-certificatemanager';
import * as route53 from 'aws-cdk-lib/aws-route53';
import type { Construct } from 'constructs';
import { allHostnames, rootDomains, rootOf, type SiteConfig } from './config';

interface CertificateStackProps extends StackProps {
  config: SiteConfig;
}

/**
 * Certificat TLS pour CloudFront.
 * Stack séparée car CloudFront exige un certificat ACM en us-east-1,
 * quelle que soit la région du reste de l'infra (crossRegionReferences
 * fait le pont vers la SiteStack).
 */
export class CertificateStack extends Stack {
  public readonly certificate: acm.ICertificate;

  constructor(scope: Construct, id: string, props: CertificateStackProps) {
    super(scope, id, props);
    const { config } = props;

    // Une zone Route53 par domaine racine (lookup — les zones existent déjà)
    const zones = new Map<string, route53.IHostedZone>(
      rootDomains(config).map((root) => [
        root,
        route53.HostedZone.fromLookup(this, `Zone-${root}`, { domainName: root }),
      ]),
    );

    const hostnames = allHostnames(config);
    const [primary, ...sans] = hostnames;

    // Validation DNS multi-zones : chaque hostname est validé dans sa zone
    const validationZones: Record<string, route53.IHostedZone> = {};
    for (const hostname of hostnames) {
      validationZones[hostname] = zones.get(rootOf(hostname))!;
    }

    this.certificate = new acm.Certificate(this, 'SiteCertificate', {
      domainName: primary!,
      subjectAlternativeNames: sans,
      validation: acm.CertificateValidation.fromDnsMultiZone(validationZones),
    });
  }
}
