import { z } from 'zod';

import type { CastingCategory, CastingRemunerationType } from '@/shared/types/api';

export const castingCategoryOptions: CastingCategory[] = [
  'DEFILE',
  'SHOOTING_PHOTO',
  'PUBLICITE',
  'MODE_EDITORIAL',
  'BEAUTE',
  'ECOMMERCE',
  'VIDEO_CLIP',
  'EVENEMENTIEL',
  'AUTRE',
];

export const remunerationTypeOptions: CastingRemunerationType[] = [
  'REMUNEREE',
  'NON_REMUNEREE',
  'EN_NATURE',
];

const optionalText = (min: number, max: number) =>
  z
    .string()
    .trim()
    .refine((value) => value === '' || value.length >= min, `${min} caractères minimum.`)
    .refine((value) => value.length <= max, `${max} caractères maximum.`);

export const castingFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(5, 'Le titre doit contenir au moins 5 caractères.')
      .max(150, '150 caractères maximum.'),
    description: z
      .string()
      .trim()
      .min(50, 'La description doit contenir au moins 50 caractères.')
      .max(5_000, '5 000 caractères maximum.'),
    category: z.enum([
      'DEFILE',
      'SHOOTING_PHOTO',
      'PUBLICITE',
      'MODE_EDITORIAL',
      'BEAUTE',
      'ECOMMERCE',
      'VIDEO_CLIP',
      'EVENEMENTIEL',
      'AUTRE',
    ]),
    city: z
      .string()
      .trim()
      .min(2, 'La ville doit contenir au moins 2 caractères.')
      .max(100, '100 caractères maximum.'),
    eventDate: z.string().min(1, 'La date de prestation est obligatoire.'),
    applicationDeadline: z.string().min(1, 'La date limite de candidature est obligatoire.'),
    remunerationType: z.enum(['REMUNEREE', 'NON_REMUNEREE', 'EN_NATURE']),
    remunerationDetail: z
      .string()
      .trim()
      .min(5, 'Précisez la rémunération (montant, nature ou absence de rémunération).')
      .max(300, '300 caractères maximum.'),
    openToBeginners: z.boolean(),
    criteriaCity: optionalText(2, 100),
    criteriaAgeBand: z.enum(['', '18-20', '21-25', '26-30', '31-35', '36+']),
    criteriaHeightBand: z.enum(['', '<160', '160-169', '170-174', '175-179', '180+']),
    criteriaSpecialty: z.enum([
      '',
      'MODE_EDITORIAL',
      'COMMERCIAL_PUBLICITE',
      'BEAUTE',
      'DEFILE',
      'PHOTO',
      'ECOMMERCE',
      'VIDEO',
    ]),
    criteriaExperience: z.enum(['', 'DEBUTANT', 'CONFIRME']),
    criteriaAvailability: optionalText(2, 100),
  })
  .superRefine((values, context) => {
    const deadline = new Date(values.applicationDeadline);
    const event = new Date(values.eventDate);

    if (Number.isNaN(deadline.getTime())) {
      context.addIssue({
        code: 'custom',
        path: ['applicationDeadline'],
        message: 'Date invalide.',
      });
    } else if (deadline.getTime() <= Date.now()) {
      context.addIssue({
        code: 'custom',
        path: ['applicationDeadline'],
        message: 'La date limite doit être dans le futur.',
      });
    }

    if (Number.isNaN(event.getTime())) {
      context.addIssue({
        code: 'custom',
        path: ['eventDate'],
        message: 'Date invalide.',
      });
    } else if (!Number.isNaN(deadline.getTime()) && deadline.getTime() >= event.getTime()) {
      context.addIssue({
        code: 'custom',
        path: ['eventDate'],
        message: 'La prestation doit avoir lieu après la date limite de candidature.',
      });
    }
  });

export type CastingFormValues = z.infer<typeof castingFormSchema>;

export function castingToPayload(values: CastingFormValues): Record<string, unknown> {
  const criteria: Record<string, string> = {};
  if (values.criteriaCity) criteria.city = values.criteriaCity;
  if (values.criteriaAgeBand) criteria.ageBand = values.criteriaAgeBand;
  if (values.criteriaHeightBand) criteria.heightBand = values.criteriaHeightBand;
  if (values.criteriaSpecialty) criteria.specialty = values.criteriaSpecialty;
  if (values.criteriaExperience) criteria.experience = values.criteriaExperience;
  if (values.criteriaAvailability) criteria.availability = values.criteriaAvailability;

  return {
    title: values.title,
    description: values.description,
    category: values.category,
    city: values.city,
    eventDate: new Date(values.eventDate).toISOString(),
    applicationDeadline: new Date(values.applicationDeadline).toISOString(),
    remunerationType: values.remunerationType,
    remunerationDetail: values.remunerationDetail,
    openToBeginners: values.openToBeginners,
    ...(Object.keys(criteria).length > 0 ? { criteria } : {}),
  };
}

export function emptyCastingFormValues(): CastingFormValues {
  return {
    title: '',
    description: '',
    category: 'DEFILE',
    city: '',
    eventDate: '',
    applicationDeadline: '',
    remunerationType: 'REMUNEREE',
    remunerationDetail: '',
    openToBeginners: false,
    criteriaCity: '',
    criteriaAgeBand: '',
    criteriaHeightBand: '',
    criteriaSpecialty: '',
    criteriaExperience: '',
    criteriaAvailability: '',
  };
}
