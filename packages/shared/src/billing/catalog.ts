/**
 * Catalogue unique des formules, des prix et des droits.
 *
 * Cette configuration est la seule source de vérité : l'API l'utilise pour
 * facturer et pour accorder les droits, le web l'utilise pour afficher les
 * formules. Ne jamais recopier un prix ou un quota ailleurs.
 *
 * Les formules gratuites (`MODEL_FREE`, `AGENCY_DISCOVERY`) n'ont pas de ligne
 * d'abonnement en base : elles s'appliquent quand aucun abonnement payant
 * n'est actif.
 */

export const BILLING_INTERVALS = ['MONTHLY', 'YEARLY'] as const;
export type BillingIntervalCode = (typeof BILLING_INTERVALS)[number];

export type PlanAudience = 'MODELE' | 'AGENCE';

/** Formules payantes stockées dans `Subscription.plan`. */
export type SubscriptionPlanCode = 'MODEL_PREMIUM' | 'AGENCY_PRO' | 'AGENCY_BUSINESS';

/** Toutes les formules, y compris les formules gratuites sans abonnement. */
export type PlanCode = 'MODEL_FREE' | 'AGENCY_DISCOVERY' | SubscriptionPlanCode;

export type PlanEntitlements = {
  /** Nombre maximal de photos. `null` = illimité. */
  maxPhotos: number | null;
  /** Nombre maximal de castings en vérification ou publiés. `null` = illimité. */
  maxActiveCastings: number | null;
  /** Nouvelles conversations autorisées par mois. `null` = illimité. */
  monthlyContacts: number | null;
  /** Plafond quotidien anti-abus, commun à toutes les formules. */
  dailyContacts: number;
  advancedFilters: boolean;
  centralizedApplications: boolean;
  favorites: boolean;
  shortlists: boolean;
  stats: boolean;
};

export type PlanFeature = {
  label: string;
  /** `true` seulement si la fonctionnalité est réellement livrée. */
  available: boolean;
};

export type PlanConfig = {
  code: PlanCode;
  /** Ligne d'abonnement associée ; `null` pour une formule gratuite. */
  subscriptionPlan: SubscriptionPlanCode | null;
  name: string;
  audience: PlanAudience;
  tagline: string;
  description: string;
  /** Montants en francs CFA ; `null` quand la formule n'existe pas pour ce pas. */
  prices: Record<BillingIntervalCode, number | null>;
  entitlements: PlanEntitlements;
  features: PlanFeature[];
  /** `true` quand toutes les contreparties affichées sont livrées. */
  available: boolean;
  highlight?: boolean;
};

const FREE_AGENCY_ENTITLEMENTS: PlanEntitlements = {
  maxPhotos: 0,
  maxActiveCastings: 1,
  monthlyContacts: 5,
  dailyContacts: 10,
  advancedFilters: false,
  centralizedApplications: false,
  favorites: false,
  shortlists: false,
  stats: false,
};

export const PLAN_CATALOG: PlanConfig[] = [
  {
    code: 'MODEL_FREE',
    subscriptionPlan: null,
    name: 'Modèle Gratuit',
    audience: 'MODELE',
    tagline: 'Votre profil, sans payer.',
    description:
      'Un profil complet, des photos guidées et des candidatures illimitées : le nécessaire pour se faire remarquer.',
    prices: { MONTHLY: 0, YEARLY: null },
    entitlements: {
      maxPhotos: 5,
      maxActiveCastings: 0,
      monthlyContacts: null,
      dailyContacts: 0,
      advancedFilters: false,
      centralizedApplications: false,
      favorites: false,
      shortlists: false,
      stats: false,
    },
    features: [
      { label: 'Profil complet et cinq photos guidées modérées', available: true },
      { label: 'Candidatures aux castings illimitées', available: true },
      { label: 'Messagerie tracée, blocable et signalable', available: true },
    ],
    available: true,
  },
  {
    code: 'MODEL_PREMIUM',
    subscriptionPlan: 'MODEL_PREMIUM',
    name: 'Modèle Premium',
    audience: 'MODELE',
    tagline: 'Pour être vue, pas seulement inscrite.',
    description:
      'Plus de photos pour montrer votre travail, et des statistiques pour comprendre ce qui intéresse les recruteurs.',
    prices: { MONTHLY: 2000, YEARLY: 18000 },
    entitlements: {
      maxPhotos: 30,
      maxActiveCastings: 0,
      monthlyContacts: null,
      dailyContacts: 0,
      advancedFilters: false,
      centralizedApplications: false,
      favorites: false,
      shortlists: false,
      stats: true,
    },
    features: [
      { label: 'Tout le plan Gratuit', available: true },
      { label: '30 photos sur votre profil', available: true },
      { label: 'Statistiques de vues des 30 derniers jours', available: true },
    ],
    available: true,
    highlight: true,
  },
  {
    code: 'AGENCY_DISCOVERY',
    subscriptionPlan: null,
    name: 'Recruteur Découverte',
    audience: 'AGENCE',
    tagline: 'Le premier cercle de prospection.',
    description:
      'Une page d’organisation vérifiée, un casting actif et cinq nouveaux contacts par mois pour commencer sereinement.',
    prices: { MONTHLY: 0, YEARLY: null },
    entitlements: FREE_AGENCY_ENTITLEMENTS,
    features: [
      { label: 'Page d’organisation vérifiée', available: true },
      { label: '1 casting actif', available: true },
      { label: '5 nouveaux contacts par mois', available: true },
      { label: 'Messagerie encadrée, quota et blocage', available: true },
    ],
    available: true,
  },
  {
    code: 'AGENCY_PRO',
    subscriptionPlan: 'AGENCY_PRO',
    name: 'Recruteur Pro',
    audience: 'AGENCE',
    tagline: 'Recruter en continu, sans friction.',
    description:
      'Trois castings actifs, trente contacts par mois et toutes vos candidatures réunies au même endroit.',
    prices: { MONTHLY: 5000, YEARLY: null },
    entitlements: {
      ...FREE_AGENCY_ENTITLEMENTS,
      maxActiveCastings: 3,
      monthlyContacts: 30,
      centralizedApplications: true,
      favorites: true,
    },
    features: [
      { label: 'Tout le plan Découverte', available: true },
      { label: '3 castings actifs', available: true },
      { label: '30 nouveaux contacts par mois', available: true },
      { label: 'Candidatures centralisées', available: true },
      { label: 'Favoris et notes d’équipe', available: false },
    ],
    available: false,
  },
  {
    code: 'AGENCY_BUSINESS',
    subscriptionPlan: 'AGENCY_BUSINESS',
    name: 'Recruteur Business',
    audience: 'AGENCE',
    tagline: 'Toute la maison, sans intermédiaire.',
    description:
      'Dix castings actifs, cent contacts par mois, des filtres avancés et des shortlists pour industrialiser votre sélection.',
    prices: { MONTHLY: 12000, YEARLY: null },
    entitlements: {
      ...FREE_AGENCY_ENTITLEMENTS,
      maxActiveCastings: 10,
      monthlyContacts: 100,
      advancedFilters: true,
      centralizedApplications: true,
      favorites: true,
      shortlists: true,
      stats: true,
    },
    features: [
      { label: 'Tout le plan Pro', available: true },
      { label: '10 castings actifs', available: true },
      { label: '100 nouveaux contacts par mois', available: true },
      { label: 'Filtres avancés', available: false },
      { label: 'Shortlists privées', available: false },
      { label: 'Statistiques de recrutement', available: false },
    ],
    available: false,
    highlight: true,
  },
];

export function planByCode(code: string): PlanConfig | undefined {
  return PLAN_CATALOG.find((plan) => plan.code === code);
}

export function planForSubscription(subscriptionPlan: string): PlanConfig | undefined {
  return PLAN_CATALOG.find((plan) => plan.subscriptionPlan === subscriptionPlan);
}

export function freePlanForAudience(audience: PlanAudience): PlanConfig {
  const plan = PLAN_CATALOG.find(
    (candidate) => candidate.audience === audience && candidate.subscriptionPlan === null,
  );
  if (!plan) {
    throw new Error(`Aucune formule gratuite pour le public ${audience}.`);
  }
  return plan;
}

export function plansForAudience(audience: PlanAudience): PlanConfig[] {
  return PLAN_CATALOG.filter((plan) => plan.audience === audience);
}

export function isPaidPlan(plan: PlanConfig): plan is PlanConfig & {
  subscriptionPlan: SubscriptionPlanCode;
} {
  return plan.subscriptionPlan !== null;
}

export function planPrice(subscriptionPlan: string, interval: BillingIntervalCode): number | null {
  const plan = planForSubscription(subscriptionPlan);
  return plan?.prices[interval] ?? null;
}

export const PLAN_ADDONS = [
  {
    name: 'Badge vérifié',
    priceFcfa: 5000,
    unit: 'une fois',
    description: 'Vérification d’identité manuelle et badge permanent sur le profil.',
    available: false,
  },
  {
    name: 'Boost 7 jours',
    priceFcfa: 1500,
    unit: '7 jours',
    description: 'Votre profil en tête des résultats de recherche pendant une semaine.',
    available: false,
  },
  {
    name: 'Casting à l’unité',
    priceFcfa: 5000,
    unit: 'par casting',
    description: 'Publication d’une annonce de casting, sans abonnement.',
    available: false,
  },
] as const;

export const PRICING_FAQ = [
  {
    question: 'Puis-je souscrire une formule aujourd’hui ?',
    answer:
      'Les formules et leurs quotas sont désormais définis. L’ouverture des paiements reste conditionnée à la livraison des contreparties encore marquées « Bientôt » (statistiques, filtres avancés, shortlists). D’ici là, aucun paiement réel n’est encaissé.',
  },
  {
    question: 'Un abonnement garantit-il un contrat ?',
    answer:
      'Non, et nous ne le dirons jamais. Un abonnement achètera de la visibilité et des outils, jamais une promesse de recrutement. Toute personne qui vous promet un contrat contre de l’argent doit être signalée.',
  },
  {
    question: 'Que se passe-t-il à l’expiration ou en cas d’impayé ?',
    answer:
      'Un impayé ouvre une période de grâce de sept jours pendant laquelle vos droits restent actifs. À la fin de cette période, le compte repasse automatiquement en formule gratuite, sans perte de contenu.',
  },
  {
    question: 'Puis-je résilier à tout moment ?',
    answer:
      'Oui. La résiliation prend effet à la fin de la période déjà payée : votre formule reste active jusqu’à cette date, puis votre compte repasse en formule gratuite.',
  },
  {
    question: 'Quels moyens de paiement accepterez-vous ?',
    answer:
      'Le paiement se fera par Mobile Money via notre agrégateur local. L’ouverture dépendra de la livraison des contreparties, pas seulement de l’intégration technique.',
  },
  {
    question: 'Mes coordonnées de paiement sont-elles stockées ?',
    answer:
      'Jamais. Le paiement sera traité par l’agrégateur ; ModelBénin ne conservera que la référence de transaction, le montant et le statut, afin d’établir votre facture et votre historique.',
  },
] as const;

/**
 * Offre entreprise hors self-service : plusieurs utilisateurs et un
 * accompagnement dédié, sur devis. Elle n'a ni prix ni quota en ligne : elle
 * n'est donc pas une `PlanConfig` et ne peut pas être souscrite seule.
 */
export const ORGANIZATION_OFFER = {
  name: 'Organisation',
  priceLabel: 'Sur devis',
  description:
    'Plusieurs utilisateurs et un accompagnement dédié pour les structures qui recrutent à grande échelle.',
  features: ['Plusieurs utilisateurs', 'Accompagnement dédié', 'Facturation adaptée'],
  contact: 'contact@modelbenin.bj',
} as const;

export const PLAN_AUDIENCES = [
  { value: 'MODELE', label: 'Modèles', note: 'Visibilité et outils de carrière' },
  { value: 'AGENCE', label: 'Agences', note: 'Recherche et sélection de talents' },
] as const;

export function intervalUnit(interval: BillingIntervalCode): string {
  return interval === 'YEARLY' ? 'an' : 'mois';
}
