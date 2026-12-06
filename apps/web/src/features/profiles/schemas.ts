import { z } from 'zod';

import { isAtLeast18 } from '@/shared/lib/age';
import type { ModelProfile, ProfileExternalLinks, ProfileSpecialty } from '@/shared/types/api';

export const PROFILE_SPECIALTY_VALUES = [
  'MODE_EDITORIAL',
  'COMMERCIAL_PUBLICITE',
  'BEAUTE',
  'DEFILE',
  'PHOTO',
  'ECOMMERCE',
  'VIDEO',
] as const satisfies readonly ProfileSpecialty[];

export const PROFILE_AVAILABILITY_VALUES = [
  'IMMEDIATE',
  'TWO_WEEKS',
  'ONE_MONTH',
  'ON_REQUEST',
] as const;

const optionalMeasurement = z
  .string()
  .trim()
  .refine(
    (value) =>
      value === '' || (/^\d{1,3}$/.test(value) && Number(value) >= 1 && Number(value) <= 300),
    'Valeur attendue entre 1 et 300.',
  );

const optionalExternalUrl = z
  .string()
  .trim()
  .max(300, '300 caractères maximum.')
  .refine(
    (value) => value === '' || /^https?:\/\/\S+$/i.test(value),
    'Le lien doit commencer par http:// ou https://.',
  );

const birthDateSchema = z
  .string()
  .min(1, 'La date de naissance est obligatoire.')
  .refine((value) => /^\d{4}-\d{2}-\d{2}$/.test(value), 'Format attendu : AAAA-MM-JJ.')
  .refine((value) => isAtLeast18(value), 'La plateforme est réservée aux 18 ans et plus.');

export const profileFormSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, 'Le nom affiché doit contenir au moins 2 caractères.')
    .max(100, '100 caractères maximum.'),
  birthDate: birthDateSchema,
  city: z
    .string()
    .trim()
    .min(2, 'La ville doit contenir au moins 2 caractères.')
    .max(100, '100 caractères maximum.'),
  heightCm: optionalMeasurement,
  chestCm: optionalMeasurement,
  waistCm: optionalMeasurement,
  hipsCm: optionalMeasurement,
  shoeSize: optionalMeasurement,
  bio: z.string().trim().max(2_000, '2 000 caractères maximum.'),
  visibility: z.enum(['PRIVATE', 'VERIFIED_AGENCIES', 'PUBLIC']),
  specialties: z.array(z.enum(PROFILE_SPECIALTY_VALUES)),
  availability: z.union([z.literal(''), z.enum(PROFILE_AVAILABILITY_VALUES)]),
  instagram: optionalExternalUrl,
  tiktok: optionalExternalUrl,
  website: optionalExternalUrl,
});

export type ProfileFormValues = z.infer<typeof profileFormSchema>;

const MEASUREMENT_KEYS = ['heightCm', 'chestCm', 'waistCm', 'hipsCm', 'shoeSize'] as const;

export function profileToFormValues(profile: ModelProfile | null): ProfileFormValues {
  return {
    displayName: profile?.displayName ?? '',
    birthDate: profile?.birthDate ?? '',
    city: profile?.city ?? '',
    heightCm: profile?.heightCm?.toString() ?? '',
    chestCm: profile?.chestCm?.toString() ?? '',
    waistCm: profile?.waistCm?.toString() ?? '',
    hipsCm: profile?.hipsCm?.toString() ?? '',
    shoeSize: profile?.shoeSize?.toString() ?? '',
    bio: profile?.bio ?? '',
    visibility: profile?.visibility ?? 'PRIVATE',
    specialties: profile?.specialties ?? [],
    availability: profile?.availability ?? '',
    instagram: profile?.externalLinks?.instagram ?? '',
    tiktok: profile?.externalLinks?.tiktok ?? '',
    website: profile?.externalLinks?.website ?? '',
  };
}

export function formValuesToPayload(values: ProfileFormValues): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    displayName: values.displayName,
    birthDate: values.birthDate,
    city: values.city,
    visibility: values.visibility,
    bio: values.bio.trim(),
    specialties: values.specialties,
    availability: values.availability === '' ? null : values.availability,
  };

  const externalLinks: ProfileExternalLinks = {};
  for (const key of ['instagram', 'tiktok', 'website'] as const) {
    const value = values[key].trim();
    if (value !== '') {
      externalLinks[key] = value;
    }
  }
  payload.externalLinks = externalLinks;

  for (const key of MEASUREMENT_KEYS) {
    const raw = values[key];
    if (raw !== '') {
      payload[key] = Number(raw);
    }
  }

  return payload;
}
