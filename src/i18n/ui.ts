export const locales = ['fr', 'en'] as const;
export type Locale = (typeof locales)[number];

export const ui = {
  fr: {
    'meta.title': 'Julien Guittard — CTO as a Service · Architecte d’applications web',
    'meta.description':
      "Julien Guittard, CTO as a Service et architecte d'applications web. 17+ ans d'expérience — PHP, Python, AWS, API-centric & CI/CD.",
    'card.aria':
      'Carte de visite de Julien Guittard. Activer pour retourner la carte et voir les contacts.',
    'eyebrow.front': 'CARTE DE VISITE — RECTO',
    'eyebrow.back': 'CARTE DE VISITE — VERSO',
    role: 'CTO as a Service · Architecte d’applications web',
    tagline: '17+ ans d’expérience — stacks PHP & Python, écosystème AWS, API-centric & CI/CD.',
    'passion.ppl': 'Pilote privé (PPL)',
    'passion.sport': 'Arts martiaux · CrossFit',
    'passion.edu': 'Éducation populaire',
    'contact.cv': 'Télécharger le CV (PDF)',
    hint: 'Cliquez sur la carte pour la retourner',
    'lang.switch': 'Langue',
  },
  en: {
    'meta.title': 'Julien Guittard — CTO as a Service · Web Application Architect',
    'meta.description':
      'Julien Guittard, CTO as a Service and web application architect. 17+ years of experience — PHP, Python, AWS, API-centric & CI/CD.',
    'card.aria':
      "Julien Guittard's business card. Activate to flip the card and see contact details.",
    'eyebrow.front': 'BUSINESS CARD — FRONT',
    'eyebrow.back': 'BUSINESS CARD — BACK',
    role: 'CTO as a Service · Web Application Architect',
    tagline: '17+ years of experience — PHP & Python stacks, AWS ecosystem, API-centric & CI/CD.',
    'passion.ppl': 'Private pilot (PPL)',
    'passion.sport': 'Martial arts · CrossFit',
    'passion.edu': 'Community education',
    'contact.cv': 'Download resume (PDF)',
    hint: 'Click the card to flip it',
    'lang.switch': 'Language',
  },
} as const;

export function t(locale: Locale) {
  return (key: keyof (typeof ui)['fr']): string => ui[locale][key];
}
