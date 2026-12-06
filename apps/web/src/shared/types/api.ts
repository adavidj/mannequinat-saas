export type UserRole = 'MODELE' | 'AGENCE' | 'FORMATEUR' | 'ADMIN';

export type ProfileLevel = 'DEBUTANT' | 'CONFIRME';

export type ProfileVisibility = 'PRIVATE' | 'VERIFIED_AGENCIES' | 'PUBLIC';

/** Tranches non sensibles : les valeurs exactes restent chiffrées. */
export type AgeBand = '18-20' | '21-25' | '26-30' | '31-35' | '36+';

export type HeightBand = '<160' | '160-169' | '170-174' | '175-179' | '180+';

export type ProfileSpecialty =
  | 'MODE_EDITORIAL'
  | 'COMMERCIAL_PUBLICITE'
  | 'BEAUTE'
  | 'DEFILE'
  | 'PHOTO'
  | 'ECOMMERCE'
  | 'VIDEO';

export type ProfileAvailability = 'IMMEDIATE' | 'TWO_WEEKS' | 'ONE_MONTH' | 'ON_REQUEST';

export type ProfileExternalLinks = {
  instagram?: string;
  tiktok?: string;
  website?: string;
};

export type PhotoKind = 'PORTRAIT' | 'FULL_BODY_FRONT' | 'FULL_BODY_PROFILE' | 'PORTFOLIO';

export type ModerationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export type OrganizationType = 'AGENCY' | 'RECRUITER' | 'TRAINING_ORGANIZATION';

export type VerificationStatus = 'PENDING' | 'VERIFIED' | 'REJECTED';

export type OwnedOrganization = {
  id: string;
  type: OrganizationType;
  name: string;
  ifu: string | null;
  rccm: string | null;
  verificationStatus: VerificationStatus;
  createdAt: string;
  updatedAt: string;
};

export type Paginated<T> = {
  items: T[];
  total: number;
  take: number;
  skip: number;
};

export type AdminOrganization = OwnedOrganization & {
  owner: { id: string; email: string };
};

export type AdminPhoto = OwnedPhotoWithUrl & {
  profile: { id: string; displayName: string; city: string };
};

export type ReportStatus = 'OPEN' | 'IN_REVIEW' | 'RESOLVED' | 'DISMISSED';

export type ReportTargetType =
  'USER' | 'PROFILE' | 'ORGANIZATION' | 'CONVERSATION' | 'MESSAGE' | 'PHOTO' | 'CASTING';

export type AdminReport = {
  id: string;
  reporterId: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: string;
  status: ReportStatus;
  createdAt: string;
  updatedAt: string;
  reporter: { id: string; email: string; role: UserRole };
};

export type UserStatus = 'ACTIVE' | 'SUSPENDED' | 'DELETED';

export type SubscriptionPlan = 'MODEL_PREMIUM' | 'AGENCY_PRO' | 'AGENCY_BUSINESS';

export type PlanCode = 'MODEL_FREE' | 'AGENCY_DISCOVERY' | SubscriptionPlan;

export type BillingInterval = 'MONTHLY' | 'YEARLY';

export type SubscriptionStatus = 'PENDING' | 'ACTIVE' | 'PAST_DUE' | 'CANCELED' | 'EXPIRED';

export type PaymentProvider = 'SIMULATED' | 'FEDAPAY' | 'KKIAPAY';

export type PaymentStatus = 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'CANCELED' | 'REFUNDED';

export type PlanEntitlements = {
  maxPhotos: number | null;
  maxActiveCastings: number | null;
  monthlyContacts: number | null;
  dailyContacts: number;
  advancedFilters: boolean;
  centralizedApplications: boolean;
  favorites: boolean;
  shortlists: boolean;
  stats: boolean;
};

export type PlanFeature = {
  label: string;
  available: boolean;
};

export type PlanConfig = {
  code: PlanCode;
  subscriptionPlan: SubscriptionPlan | null;
  name: string;
  audience: 'MODELE' | 'AGENCE';
  tagline: string;
  description: string;
  prices: Record<BillingInterval, number | null>;
  entitlements: PlanEntitlements;
  features: PlanFeature[];
  available: boolean;
  highlight?: boolean;
};

export type BillingPlan = PlanConfig;

export type EntitlementsSummary = {
  planCode: PlanCode;
  planName: string;
  audience: 'MODELE' | 'AGENCE';
  source: 'SUBSCRIPTION' | 'PILOT' | 'FREE';
  entitlements: PlanEntitlements;
  usage: {
    photos: number;
    activeCastings: number;
    monthlyContacts: number;
  };
};

export type ProfileStats = {
  totalViews: number;
  viewsLast30Days: number;
  organizations: number;
  generatedAt: string;
};

export type SubscriptionView = {
  id: string;
  plan: SubscriptionPlan;
  planName: string;
  interval: BillingInterval;
  intervalLabel: string;
  status: SubscriptionStatus;
  priceFcfa: number | null;
  startsAt: string | null;
  renewAt: string | null;
  endsAt: string | null;
  cancelAtPeriodEnd: boolean;
};

export type BillingPayment = {
  id: string;
  invoiceNumber: string | null;
  amountFcfa: number;
  provider: PaymentProvider;
  status: PaymentStatus;
  description: string | null;
  plan: SubscriptionPlan | null;
  interval: BillingInterval | null;
  createdAt: string;
  paidAt: string | null;
};

export type BillingOverview = {
  generatedAt: string;
  mode: 'disabled' | 'simulation' | 'live';
  simulation: boolean;
  provider: 'SIMULATED' | 'FEDAPAY';
  plans: BillingPlan[];
  entitlements: EntitlementsSummary;
  subscription: SubscriptionView | null;
  payments: BillingPayment[];
  totalPayments: number;
};

export type BillingCheckoutResult = {
  payment: BillingPayment;
  checkout: {
    mode: 'simulated' | 'redirect';
    provider: PaymentProvider;
    checkoutUrl: string | null;
    reference: string;
  };
};

export type Invoice = {
  number: string;
  issuedAt: string;
  paidAt: string | null;
  status: PaymentStatus;
  amountFcfa: number;
  currency: 'XOF';
  description: string;
  planName: string | null;
  intervalLabel: string | null;
  provider: PaymentProvider;
  providerReference: string;
  customer: { email: string };
  seller: { name: string; address: string; contact: string };
  period: { startsAt: string | null; renewAt: string | null } | null;
};

export type AdminUser = {
  id: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  emailVerifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AdminStats = {
  generatedAt: string;
  users: {
    total: number;
    active: number;
    suspended: number;
    deleted: number;
    verified: number;
    unverified: number;
    newLast7Days: number;
    newLast30Days: number;
    byRole: Record<UserRole, number>;
  };
  profiles: {
    total: number;
    byLevel: Record<ProfileLevel, number>;
    byVisibility: Record<ProfileVisibility, number>;
  };
  photos: {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
  };
  experiences: {
    total: number;
    pending: number;
    verified: number;
  };
  organizations: {
    total: number;
    pending: number;
    verified: number;
    rejected: number;
  };
  reports: {
    total: number;
    open: number;
    inReview: number;
    resolved: number;
    dismissed: number;
  };
  messaging: {
    conversations: number;
    messages: number;
    messagesLast7Days: number;
  };
  castings: {
    total: number;
    pending: number;
    published: number;
  };
  applications: {
    total: number;
    newLast7Days: number;
  };
  activity: Array<{
    id: string;
    action: string;
    entityType: string;
    entityId: string;
    createdAt: string;
    actor: { id: string; email: string; role: UserRole } | null;
  }>;
};

export type DiscoveryPhoto = {
  id: string;
  kind: PhotoKind;
  url: string;
  urlExpiresAt: string;
};

export type DiscoveryModel = {
  id: string;
  displayName: string;
  city: string;
  level: ProfileLevel;
  bio: string | null;
  ageBand: AgeBand | null;
  heightBand: HeightBand | null;
  specialties: ProfileSpecialty[];
  availability: ProfileAvailability | null;
  externalLinks: ProfileExternalLinks | null;
  favorite: boolean;
  photos: DiscoveryPhoto[];
};

export type ShortlistSummary = {
  id: string;
  name: string;
  itemCount: number;
  createdAt: string;
  updatedAt: string;
};

export type ShortlistDetail = ShortlistSummary & {
  items: Array<{
    id: string;
    note: string | null;
    createdAt: string;
    profile: DiscoveryModel;
  }>;
};

export type ConversationSummary = {
  id: string;
  organizationId: string;
  profileId: string;
  createdAt: string;
  updatedAt: string;
  organization: { id: string; name: string };
  profile: { id: string; displayName: string };
};

export type ConversationMessage = {
  id: string;
  senderId: string;
  body: string;
  sentAt: string;
};

export type BlockedOrganization = {
  organization: { id: string; name: string; type: OrganizationType };
  blockedAt: string;
};

export type SessionUser = {
  id: string;
  email: string;
  role: UserRole;
  emailVerifiedAt: string | null;
};

export type AuthTokens = {
  accessToken: string;
  refreshToken: string;
};

export type AuthResponse = AuthTokens & {
  user: SessionUser;
  emailVerificationToken?: string;
  message?: string;
};

export type ModelProfile = {
  id: string;
  level: ProfileLevel;
  displayName: string;
  birthDate: string;
  city: string;
  heightCm: number | null;
  chestCm: number | null;
  waistCm: number | null;
  hipsCm: number | null;
  shoeSize: number | null;
  visibility: ProfileVisibility;
  bio: string | null;
  ageBand: AgeBand | null;
  heightBand: HeightBand | null;
  specialties: ProfileSpecialty[];
  externalLinks: ProfileExternalLinks | null;
  availability: ProfileAvailability | null;
  createdAt: string;
  updatedAt: string;
};

export type OwnedPhoto = {
  id: string;
  kind: PhotoKind;
  moderationStatus: ModerationStatus;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  visibilityConsent: ProfileVisibility;
  visibilityConsentAt: string;
  createdAt: string;
};

export type OwnedPhotoWithUrl = OwnedPhoto & {
  signedUrl: string;
  signedUrlExpiresAt: string;
};

export type OwnedExperience = {
  id: string;
  title: string;
  org: string;
  startDate: string;
  endDate: string | null;
  verified: boolean;
  hasProof: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AdminExperience = OwnedExperience & {
  profile: {
    id: string;
    displayName: string;
    city: string;
    user: { email: string };
  };
};

export type NotificationType =
  | 'WELCOME'
  | 'MESSAGE_RECEIVED'
  | 'PHOTO_APPROVED'
  | 'PHOTO_REJECTED'
  | 'EXPERIENCE_APPROVED'
  | 'EXPERIENCE_REJECTED'
  | 'ORGANIZATION_APPROVED'
  | 'ORGANIZATION_REJECTED'
  | 'CASTING_APPROVED'
  | 'CASTING_REJECTED'
  | 'CASTING_CLOSED'
  | 'APPLICATION_RECEIVED'
  | 'APPLICATION_STATUS_UPDATED'
  | 'APPLICATION_WITHDRAWN'
  | 'REPORT_UPDATED'
  | 'ACCOUNT_SUSPENDED'
  | 'ACCOUNT_REACTIVATED';

export type NotificationItem = {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
};

export type NotificationList = {
  items: NotificationItem[];
  total: number;
  unreadCount: number;
  take: number;
  skip: number;
};

export type CastingCategory =
  | 'DEFILE'
  | 'SHOOTING_PHOTO'
  | 'PUBLICITE'
  | 'MODE_EDITORIAL'
  | 'BEAUTE'
  | 'ECOMMERCE'
  | 'VIDEO_CLIP'
  | 'EVENEMENTIEL'
  | 'AUTRE';

export type CastingRemunerationType = 'REMUNEREE' | 'NON_REMUNEREE' | 'EN_NATURE';

export type CastingStatus = 'BROUILLON' | 'EN_VERIFICATION' | 'PUBLIE' | 'CLOS' | 'REFUSE';

export type ApplicationStatus =
  'ENVOYEE' | 'VUE' | 'PRESELECTIONNEE' | 'RETENUE' | 'DECLINEE' | 'RETIREE';

export type CastingAgeBand = '18-20' | '21-25' | '26-30' | '31-35' | '36+';

export type CastingHeightBand = '<160' | '160-169' | '170-174' | '175-179' | '180+';

export type CastingSpecialty =
  'MODE_EDITORIAL' | 'COMMERCIAL_PUBLICITE' | 'BEAUTE' | 'DEFILE' | 'PHOTO' | 'ECOMMERCE' | 'VIDEO';

export type CastingCriteria = {
  city?: string;
  ageBand?: CastingAgeBand;
  heightBand?: CastingHeightBand;
  specialty?: CastingSpecialty;
  experience?: ProfileLevel;
  availability?: string;
};

export type PublicCasting = {
  id: string;
  title: string;
  description: string;
  category: CastingCategory;
  city: string;
  eventDate: string;
  applicationDeadline: string;
  remunerationType: CastingRemunerationType;
  remunerationDetail: string;
  openToBeginners: boolean;
  criteria: CastingCriteria | null;
  status: CastingStatus;
  organization: { id: string; name: string };
  applicationCount: number;
  publishedAt: string | null;
};

export type CastingDetail = PublicCasting & {
  hasApplied: boolean;
  applicationStatus: ApplicationStatus | null;
  canApply: boolean;
  applyBlockedReason: string | null;
};

export type OwnedCasting = PublicCasting & {
  organizationId: string;
  requiresEnhancedReview: boolean;
  flaggedTerms: string[];
  rejectionReason: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ApplicationCastingSummary = {
  id: string;
  title: string;
  city: string;
  eventDate: string;
  applicationDeadline: string;
  status: CastingStatus;
  organization: { id: string; name: string };
};

export type OwnedApplication = {
  id: string;
  status: ApplicationStatus;
  coverMessage: string | null;
  consentText: string;
  consentAt: string;
  viewedAt: string | null;
  shortlistedAt: string | null;
  selectedAt: string | null;
  declinedAt: string | null;
  withdrawnAt: string | null;
  createdAt: string;
  updatedAt: string;
  casting: ApplicationCastingSummary;
};

export type RecruiterApplication = OwnedApplication & {
  profile: {
    id: string;
    displayName: string;
    city: string;
    level: ProfileLevel;
    bio: string | null;
    photos: DiscoveryPhoto[];
  };
};
