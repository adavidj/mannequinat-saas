import type {
  AgeBand,
  ApplicationStatus,
  BillingInterval,
  CastingCategory,
  CastingRemunerationType,
  CastingStatus,
  HeightBand,
  ModerationStatus,
  OrganizationType,
  PaymentProvider,
  PaymentStatus,
  PhotoKind,
  ProfileAvailability,
  ProfileLevel,
  ProfileSpecialty,
  ProfileVisibility,
  ReportStatus,
  ReportTargetType,
  SubscriptionStatus,
  UserRole,
  UserStatus,
  VerificationStatus,
} from '../types/api';

export const ROLE_LABELS: Record<UserRole, string> = {
  MODELE: 'Modèle',
  AGENCE: 'Agence',
  FORMATEUR: 'Organisme de formation',
  ADMIN: 'Administrateur',
};

export const USER_STATUS_LABELS: Record<UserStatus, string> = {
  ACTIVE: 'Actif',
  SUSPENDED: 'Suspendu',
  DELETED: 'Supprimé',
};

export const USER_STATUS_STYLES: Record<UserStatus, string> = {
  ACTIVE: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  SUSPENDED: 'bg-red-50 text-red-800 ring-red-200',
  DELETED: 'bg-slate-100 text-slate-700 ring-slate-200',
};

export const SUBSCRIPTION_STATUS_LABELS: Record<SubscriptionStatus, string> = {
  PENDING: 'En attente de paiement',
  ACTIVE: 'Actif',
  PAST_DUE: 'Impayé',
  CANCELED: 'Résilié',
  EXPIRED: 'Expiré',
};

export const SUBSCRIPTION_STATUS_STYLES: Record<SubscriptionStatus, string> = {
  PENDING: 'bg-amber-50 text-amber-800 ring-amber-200',
  ACTIVE: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  PAST_DUE: 'bg-orange-50 text-orange-800 ring-orange-200',
  CANCELED: 'bg-slate-100 text-slate-700 ring-slate-200',
  EXPIRED: 'bg-slate-100 text-slate-600 ring-slate-200',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  PENDING: 'En attente',
  SUCCEEDED: 'Payé',
  FAILED: 'Échoué',
  CANCELED: 'Annulé',
  REFUNDED: 'Remboursé',
};

export const PAYMENT_STATUS_STYLES: Record<PaymentStatus, string> = {
  PENDING: 'bg-amber-50 text-amber-800 ring-amber-200',
  SUCCEEDED: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  FAILED: 'bg-red-50 text-red-800 ring-red-200',
  CANCELED: 'bg-slate-100 text-slate-700 ring-slate-200',
  REFUNDED: 'bg-sky-50 text-sky-800 ring-sky-200',
};

export const PAYMENT_PROVIDER_LABELS: Record<PaymentProvider, string> = {
  SIMULATED: 'Paiement simulé',
  FEDAPAY: 'FedaPay · Mobile Money',
  KKIAPAY: 'KKiaPay · Mobile Money',
};

export const BILLING_INTERVAL_LABELS: Record<BillingInterval, string> = {
  MONTHLY: 'Mensuel',
  YEARLY: 'Annuel',
};

export const BILLING_INTERVAL_SHORT_LABELS: Record<BillingInterval, string> = {
  MONTHLY: 'mois',
  YEARLY: 'an',
};

export function formatFcfa(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '—';
  }
  return `${new Intl.NumberFormat('fr-FR').format(value)} FCFA`;
}

export const PROFILE_LEVEL_LABELS: Record<ProfileLevel, string> = {
  DEBUTANT: 'Débutant',
  CONFIRME: 'Confirmé',
};

export const VISIBILITY_LABELS: Record<ProfileVisibility, string> = {
  PRIVATE: 'Privé',
  VERIFIED_AGENCIES: 'Agences vérifiées',
  PUBLIC: 'Public',
};

export const AGE_BAND_LABELS: Record<AgeBand, string> = {
  '18-20': '18 à 20 ans',
  '21-25': '21 à 25 ans',
  '26-30': '26 à 30 ans',
  '31-35': '31 à 35 ans',
  '36+': '36 ans et plus',
};

export const HEIGHT_BAND_LABELS: Record<HeightBand, string> = {
  '<160': 'Moins de 160 cm',
  '160-169': '160 à 169 cm',
  '170-174': '170 à 174 cm',
  '175-179': '175 à 179 cm',
  '180+': '180 cm et plus',
};

export const PROFILE_SPECIALTY_LABELS: Record<ProfileSpecialty, string> = {
  MODE_EDITORIAL: 'Mode et éditorial',
  COMMERCIAL_PUBLICITE: 'Commercial et publicité',
  BEAUTE: 'Beauté',
  DEFILE: 'Défilé',
  PHOTO: 'Photo',
  ECOMMERCE: 'E-commerce',
  VIDEO: 'Vidéo',
};

export const PROFILE_AVAILABILITY_LABELS: Record<ProfileAvailability, string> = {
  IMMEDIATE: 'Disponible immédiatement',
  TWO_WEEKS: 'Disponible sous 2 semaines',
  ONE_MONTH: 'Disponible sous 1 mois',
  ON_REQUEST: 'Sur demande',
};

export const MODERATION_LABELS: Record<ModerationStatus, string> = {
  PENDING: 'En attente de modération',
  APPROVED: 'Approuvée',
  REJECTED: 'Refusée',
};

export const MODERATION_STYLES: Record<ModerationStatus, string> = {
  PENDING: 'bg-amber-50 text-amber-800 ring-amber-200',
  APPROVED: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  REJECTED: 'bg-red-50 text-red-800 ring-red-200',
};

export const ORGANIZATION_TYPE_LABELS: Record<OrganizationType, string> = {
  AGENCY: 'Agence',
  RECRUITER: 'Recruteur',
  TRAINING_ORGANIZATION: 'Organisme de formation',
};

export const VERIFICATION_LABELS: Record<VerificationStatus, string> = {
  PENDING: 'En attente de vérification',
  VERIFIED: 'Vérifiée',
  REJECTED: 'Refusée',
};

export const VERIFICATION_STYLES: Record<VerificationStatus, string> = {
  PENDING: 'bg-amber-50 text-amber-800 ring-amber-200',
  VERIFIED: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  REJECTED: 'bg-red-50 text-red-800 ring-red-200',
};

export const PHOTO_KIND_LABELS: Record<PhotoKind, string> = {
  PORTRAIT: 'Portrait',
  FULL_BODY_FRONT: 'Plein pied — face',
  FULL_BODY_PROFILE: 'Plein pied — profil',
  PORTFOLIO: 'Portfolio',
};

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  OPEN: 'Ouvert',
  IN_REVIEW: 'En cours',
  RESOLVED: 'Résolu',
  DISMISSED: 'Classé sans suite',
};

export const REPORT_STATUS_STYLES: Record<ReportStatus, string> = {
  OPEN: 'bg-red-50 text-red-800 ring-red-200',
  IN_REVIEW: 'bg-amber-50 text-amber-800 ring-amber-200',
  RESOLVED: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  DISMISSED: 'bg-slate-100 text-slate-700 ring-slate-200',
};

export const REPORT_TARGET_LABELS: Record<ReportTargetType, string> = {
  USER: 'Compte',
  PROFILE: 'Profil',
  ORGANIZATION: 'Organisation',
  CONVERSATION: 'Conversation',
  MESSAGE: 'Message',
  PHOTO: 'Photo',
  CASTING: 'Casting',
};

export const CASTING_CATEGORY_LABELS: Record<CastingCategory, string> = {
  DEFILE: 'Défilé',
  SHOOTING_PHOTO: 'Shooting photo',
  PUBLICITE: 'Publicité',
  MODE_EDITORIAL: 'Mode éditoriale',
  BEAUTE: 'Beauté',
  ECOMMERCE: 'E-commerce',
  VIDEO_CLIP: 'Clip vidéo',
  EVENEMENTIEL: 'Événementiel',
  AUTRE: 'Autre',
};

export const REMUNERATION_TYPE_LABELS: Record<CastingRemunerationType, string> = {
  REMUNEREE: 'Rémunérée',
  NON_REMUNEREE: 'Non rémunérée',
  EN_NATURE: 'Rémunération en nature',
};

export const CASTING_STATUS_LABELS: Record<CastingStatus, string> = {
  BROUILLON: 'Brouillon',
  EN_VERIFICATION: 'En vérification',
  PUBLIE: 'Publié',
  CLOS: 'Clos',
  REFUSE: 'Refusé',
};

export const CASTING_STATUS_STYLES: Record<CastingStatus, string> = {
  BROUILLON: 'bg-slate-100 text-slate-700 ring-slate-200',
  EN_VERIFICATION: 'bg-amber-50 text-amber-800 ring-amber-200',
  PUBLIE: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  CLOS: 'bg-slate-100 text-slate-600 ring-slate-200',
  REFUSE: 'bg-red-50 text-red-800 ring-red-200',
};

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  ENVOYEE: 'Envoyée',
  VUE: 'Vue par le recruteur',
  PRESELECTIONNEE: 'Présélectionnée',
  RETENUE: 'Retenue',
  DECLINEE: 'Non retenue',
  RETIREE: 'Retirée',
};

export const APPLICATION_STATUS_STYLES: Record<ApplicationStatus, string> = {
  ENVOYEE: 'bg-sky-50 text-sky-800 ring-sky-200',
  VUE: 'bg-brand-50 text-brand-800 ring-brand-200',
  PRESELECTIONNEE: 'bg-amber-50 text-amber-800 ring-amber-200',
  RETENUE: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  DECLINEE: 'bg-red-50 text-red-800 ring-red-200',
  RETIREE: 'bg-slate-100 text-slate-600 ring-slate-200',
};

export function formatDate(value: string | null | undefined): string {
  if (!value) {
    return '—';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' }).format(date);
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) {
    return '—';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} o`;
  }
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} Ko`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}
