import { PROFILE_AVAILABILITIES, PROFILE_SPECIALTIES } from '@modelbenin/shared';
import { z } from 'zod';

const measurementSchema = z.coerce.number().int().positive().max(300);
const visibilitySchema = z.enum(['PRIVATE', 'VERIFIED_AGENCIES', 'PUBLIC']);

const externalLinkSchema = z
  .string()
  .trim()
  .max(300)
  .refine((value) => /^https?:\/\//i.test(value), 'Le lien doit commencer par http:// ou https://.')
  .refine((value) => {
    try {
      new URL(value);
      return true;
    } catch {
      return false;
    }
  }, 'Lien invalide.');

export const externalLinksSchema = z
  .object({
    instagram: externalLinkSchema.optional(),
    tiktok: externalLinkSchema.optional(),
    website: externalLinkSchema.optional(),
  })
  .strict();
export type ExternalLinksDto = z.infer<typeof externalLinksSchema>;

const profileFields = {
  displayName: z.string().trim().min(2).max(100),
  birthDate: z.iso.date(),
  city: z.string().trim().min(2).max(100),
  heightCm: measurementSchema.optional(),
  chestCm: measurementSchema.optional(),
  waistCm: measurementSchema.optional(),
  hipsCm: measurementSchema.optional(),
  shoeSize: measurementSchema.optional(),
  visibility: visibilitySchema.optional(),
  bio: z.string().trim().max(2_000).optional(),
  specialties: z.array(z.enum(PROFILE_SPECIALTIES)).max(PROFILE_SPECIALTIES.length).optional(),
  externalLinks: externalLinksSchema.optional(),
  availability: z.enum(PROFILE_AVAILABILITIES).nullable().optional(),
};

export const createProfileSchema = z.object(profileFields);
export type CreateProfileDto = z.infer<typeof createProfileSchema>;

export const updateProfileSchema = z.object(profileFields).partial();
export type UpdateProfileDto = z.infer<typeof updateProfileSchema>;
