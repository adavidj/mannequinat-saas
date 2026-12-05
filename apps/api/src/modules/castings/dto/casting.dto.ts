import { z } from 'zod';

export const castingCategories = [
  'DEFILE',
  'SHOOTING_PHOTO',
  'PUBLICITE',
  'MODE_EDITORIAL',
  'BEAUTE',
  'ECOMMERCE',
  'VIDEO_CLIP',
  'EVENEMENTIEL',
  'AUTRE',
] as const;

export const remunerationTypes = ['REMUNEREE', 'NON_REMUNEREE', 'EN_NATURE'] as const;

export const ageBands = ['18-20', '21-25', '26-30', '31-35', '36+'] as const;
export const heightBands = ['<160', '160-169', '170-174', '175-179', '180+'] as const;
export const specialties = [
  'MODE_EDITORIAL',
  'COMMERCIAL_PUBLICITE',
  'BEAUTE',
  'DEFILE',
  'PHOTO',
  'ECOMMERCE',
  'VIDEO',
] as const;

/**
 * Critères autorisés d'une annonce. Tout autre champ est refusé : les critères
 * discriminatoires ne peuvent donc pas être saisis dans une structure libre.
 */
export const castingCriteriaSchema = z
  .object({
    city: z.string().trim().min(2).max(100).optional(),
    ageBand: z.enum(ageBands).optional(),
    heightBand: z.enum(heightBands).optional(),
    specialty: z.enum(specialties).optional(),
    experience: z.enum(['DEBUTANT', 'CONFIRME']).optional(),
    availability: z.string().trim().min(2).max(100).optional(),
  })
  .strict();

export type CastingCriteria = z.infer<typeof castingCriteriaSchema>;

const castingFields = {
  title: z.string().trim().min(5).max(150),
  description: z.string().trim().min(50).max(5_000),
  category: z.enum(castingCategories),
  city: z.string().trim().min(2).max(100),
  eventDate: z.coerce.date(),
  applicationDeadline: z.coerce.date(),
  remunerationType: z.enum(remunerationTypes),
  remunerationDetail: z.string().trim().min(5).max(300),
  openToBeginners: z.boolean().default(false),
  criteria: castingCriteriaSchema.optional(),
};

function validateDates(data: { eventDate: Date; applicationDeadline: Date }): boolean {
  return data.applicationDeadline.getTime() < data.eventDate.getTime();
}

export const createCastingSchema = z
  .object(castingFields)
  .refine((data) => data.applicationDeadline.getTime() > Date.now(), {
    message: 'La date limite de candidature doit être dans le futur.',
    path: ['applicationDeadline'],
  })
  .refine(validateDates, {
    message: 'La date limite doit précéder la date de prestation.',
    path: ['applicationDeadline'],
  });
export type CreateCastingDto = z.infer<typeof createCastingSchema>;

export const updateCastingSchema = z
  .object({
    title: castingFields.title.optional(),
    description: castingFields.description.optional(),
    category: castingFields.category.optional(),
    city: castingFields.city.optional(),
    eventDate: castingFields.eventDate.optional(),
    applicationDeadline: castingFields.applicationDeadline.optional(),
    remunerationType: castingFields.remunerationType.optional(),
    remunerationDetail: castingFields.remunerationDetail.optional(),
    openToBeginners: castingFields.openToBeginners.optional(),
    criteria: castingCriteriaSchema.nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Aucune modification fournie.',
  });
export type UpdateCastingDto = z.infer<typeof updateCastingSchema>;

export const reviewCastingSchema = z
  .object({
    decision: z.enum(['PUBLIE', 'REFUSE']),
    rejectionReason: z.string().trim().min(10).max(1_000).optional(),
  })
  .refine((data) => data.decision !== 'REFUSE' || Boolean(data.rejectionReason), {
    message: 'Un motif est obligatoire pour refuser une annonce.',
    path: ['rejectionReason'],
  });
export type ReviewCastingDto = z.infer<typeof reviewCastingSchema>;

export const castingSearchQuerySchema = z.object({
  city: z.string().trim().min(2).max(100).optional(),
  category: z.enum(castingCategories).optional(),
  openToBeginners: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  q: z.string().trim().min(2).max(100).optional(),
  take: z.coerce.number().int().min(1).max(50).default(20),
  skip: z.coerce.number().int().min(0).default(0),
});
export type CastingSearchQueryDto = z.infer<typeof castingSearchQuerySchema>;

export const organizationCastingQuerySchema = z.object({
  status: z
    .enum(['BROUILLON', 'EN_VERIFICATION', 'PUBLIE', 'CLOS', 'REFUSE'])
    .optional(),
  take: z.coerce.number().int().min(1).max(100).default(50),
  skip: z.coerce.number().int().min(0).default(0),
});
export type OrganizationCastingQueryDto = z.infer<typeof organizationCastingQuerySchema>;

export const adminCastingQuerySchema = z.object({
  status: z
    .enum(['BROUILLON', 'EN_VERIFICATION', 'PUBLIE', 'CLOS', 'REFUSE'])
    .optional(),
  take: z.coerce.number().int().min(1).max(100).default(50),
  skip: z.coerce.number().int().min(0).default(0),
});
export type AdminCastingQueryDto = z.infer<typeof adminCastingQuerySchema>;
