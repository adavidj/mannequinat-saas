/**
 * Le catalogue des formules vit dans `@modelbenin/shared` : l'API facture et
 * accorde les droits depuis cette même configuration. Ce fichier ne fait que
 * réexporter pour les pages publiques ; ne jamais recopier un prix ni un quota.
 */
export {
  ORGANIZATION_OFFER,
  PLAN_ADDONS,
  PLAN_AUDIENCES,
  PLAN_CATALOG,
  PRICING_FAQ,
  intervalUnit,
} from '@modelbenin/shared';

export type { PlanConfig, PlanFeature } from '@modelbenin/shared';
