export interface SiteConfig {
  /**
   * ID du compte AWS cible (12 chiffres). Recommandé de le fixer ici :
   * les lookups Route53 exigent un compte explicite, indépendamment des
   * credentials actifs. À défaut, CDK_DEFAULT_ACCOUNT sera utilisé.
   */
  account?: string;
  /** Domaine canonique du site */
  domain: string;
  /**
   * Domaines additionnels à rediriger en 301 vers le domaine canonique
   * (ex: 'julienguittard.fr'). Leur zone hébergée Route53 doit exister
   * dans ce compte AWS.
   */
  redirectDomains: string[];
  /** Région du bucket S3 et de la stack principale */
  region: string;
  /** Créer le rôle IAM assumable par GitHub Actions (OIDC) */
  enableGithubOidc: boolean;
  /** Repo GitHub autorisé à déployer, au format owner/repo */
  githubRepository: string;
  /**
   * Créer le provider OIDC GitHub dans le compte.
   * Passer à false s'il existe déjà (un seul par compte AWS).
   */
  createGithubOidcProvider: boolean;
}

export const config: SiteConfig = {
  account: process.env.CDK_ACCOUNT, // ou en dur : '123456789012'
  domain: 'julienguittard.com',
  redirectDomains: [], // ex: ['julienguittard.fr', 'julienguittard.net']
  region: 'eu-west-3',
  enableGithubOidc: true,
  githubRepository: 'jguittard/julienguittard.com',
  createGithubOidcProvider: true,
};

/** Tous les hostnames servis : apex + www de chaque domaine */
export function allHostnames(cfg: SiteConfig): string[] {
  const roots = [cfg.domain, ...cfg.redirectDomains];
  return roots.flatMap((d) => [d, `www.${d}`]);
}

/** Domaines racine, chacun correspondant à une zone Route53 */
export function rootDomains(cfg: SiteConfig): string[] {
  return [cfg.domain, ...cfg.redirectDomains];
}

/** Retrouve le domaine racine d'un hostname (strip du préfixe www.) */
export function rootOf(hostname: string): string {
  return hostname.replace(/^www\./, '');
}
