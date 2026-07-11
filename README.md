# julienguittard.com

Page personnelle façon carte de visite (vCard) recto/verso. Statique, bilingue FR/EN, optimisée SEO. Construite avec [Astro](https://astro.build) 5 et [Tailwind CSS](https://tailwindcss.com) 4, hébergée sur S3 + CloudFront.

## Démarrage

```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # génère dist/
npm run preview    # prévisualise le build
```

## Structure

```
src/
├── i18n/ui.ts             # dictionnaires FR / EN
├── styles/global.css      # tokens Tailwind v4 (palette du logo, typos)
├── layouts/Base.astro     # <head> SEO : meta, OG, hreflang, canonical, JSON-LD Person
├── components/Card.astro  # la carte recto/verso
└── pages/
    ├── index.astro        # /      (français, langue par défaut)
    └── en/index.astro     # /en/   (anglais)
public/                    # robots.txt, favicons, portrait, logo, og-image
infra/
├── cloudfront-viewer-request.js  # Function : 301 domaines + URL propres
└── cdk/                          # Infra AWS complète (CDK TypeScript, 2 stacks)
scripts/deploy.sh          # sync S3 + invalidation CloudFront
```

## i18n & SEO

- Deux vraies pages statiques : `/` (fr) et `/en/` (en) — contenu intégralement pré-rendu.
- Balises `hreflang` croisées + `x-default` → pas de contenu dupliqué, bonne version servie par Google.
- `canonical` propre à chaque langue, `og:locale` + alternate.
- JSON-LD `schema.org/Person` avec `sameAs` (LinkedIn, GitHub, X, Malt).
- `sitemap-index.xml` généré par `@astrojs/sitemap` (annotations i18n incluses), déclaré dans `robots.txt`.
- Pas de redirection automatique par `Accept-Language` (Googlebot crawle en `en-US`) : le
  changement de langue est un lien visible FR/EN.

Après le premier déploiement : déclarer la propriété dans
[Google Search Console](https://search.google.com/search-console) et soumettre le sitemap.

## Infrastructure AWS (CDK TypeScript)

Toute l'infra est définie dans `infra/cdk` : S3 privé + OAC, certificat ACM,
CloudFront + Function, enregistrements Route53 et rôle de déploiement GitHub OIDC.

Deux stacks :

| Stack | Région | Contenu |
|---|---|---|
| `JulienGuittardCertificate` | `us-east-1` | Certificat ACM (exigence CloudFront), validation DNS automatique |
| `JulienGuittardSite` | `eu-west-3` | Bucket S3, CloudFront Function, distribution, alias Route53 A/AAAA, rôle OIDC |

La configuration (domaine, domaines à rediriger, repo GitHub…) est centralisée
dans `infra/cdk/lib/config.ts`. Pour rediriger d'autres TLD, il suffit d'ajouter
le domaine dans `redirectDomains` (sa zone Route53 doit exister dans le compte) :
le certificat, les alias CloudFront et les enregistrements DNS suivent, et la
CloudFront Function (`infra/cloudfront-viewer-request.js`) fait le 301 vers le
domaine canonique. Elle réécrit aussi les URL propres (`/en/` → `/en/index.html`),
indispensable avec un bucket privé.

### Premier déploiement

```bash
cd infra/cdk
npm install

# une seule fois par compte/région :
npx cdk bootstrap aws://ACCOUNT_ID/eu-west-3 aws://ACCOUNT_ID/us-east-1

npx cdk diff        # prévisualiser
npx cdk deploy --all
```

Les outputs de la stack donnent `BucketName`, `DistributionId` et
`GithubDeployRoleArn` — à renseigner dans les secrets GitHub (`S3_BUCKET`,
`CLOUDFRONT_DISTRIBUTION_ID`, `AWS_DEPLOY_ROLE_ARN`) ou dans les variables de
`scripts/deploy.sh`.

Puis publier le site :

```bash
BUCKET=$(depuis les outputs) DISTRIBUTION_ID=$(idem) npm run deploy
```

Notes :
- Le provider OIDC GitHub est unique par compte AWS : si un autre projet l'a
  déjà créé, passer `createGithubOidcProvider: false` dans `config.ts`.
- Le bucket est en `RemovalPolicy.RETAIN` : un `cdk destroy` ne supprimera pas
  le contenu du site.

## CI/CD (optionnel)

`.github/workflows/deploy.yml` déploie sur push `main` via un rôle IAM assumé en OIDC
(aucune clé stockée). Secrets à créer dans le repo : `AWS_DEPLOY_ROLE_ARN`, `S3_BUCKET`,
`CLOUDFRONT_DISTRIBUTION_ID` — les trois sont fournis par les outputs CDK,
le rôle et ses permissions étant créés par la stack (`enableGithubOidc: true`).

## TODO

- [ ] Search Console : vérifier la propriété + soumettre le sitemap après le premier déploiement.
