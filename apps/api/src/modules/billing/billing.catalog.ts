import type { BillingInterval, SubscriptionPlan } from '@prisma/client';
import {
  type BillingIntervalCode,
  type PlanAudience,
  type PlanConfig,
  PLAN_ADDONS,
  PLAN_CATALOG,
  planForSubscription,
  planPrice as sharedPlanPrice,
  plansForAudience as sharedPlansForAudience,
} from '@modelbenin/shared';

export type { PlanAudience, PlanConfig as BillingPlan };

/**
 * Catalogue unique : les montants et les droits viennent de
 * `@modelbenin/shared`, jamais d'une copie locale.
 */
export const BILLING_PLANS: PlanConfig[] = PLAN_CATALOG;

export const BILLING_ADDONS = PLAN_ADDONS;

export function findPlan(code: SubscriptionPlan | string): PlanConfig | null {
  return planForSubscription(code) ?? null;
}

export function planPrice(
  code: SubscriptionPlan | string,
  interval: BillingInterval | BillingIntervalCode,
): number | null {
  return sharedPlanPrice(code, interval as BillingIntervalCode);
}

export function plansForAudience(audience: PlanAudience): PlanConfig[] {
  return sharedPlansForAudience(audience);
}
