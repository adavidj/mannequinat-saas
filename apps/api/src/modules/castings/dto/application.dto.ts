import { z } from 'zod';

export const applyToCastingSchema = z.object({
  // Le consentement explicite est obligatoire : il autorise cette organisation
  // à consulter le profil du modèle pour ce casting uniquement.
  consent: z.literal(true, {
    message: "Le consentement de partage du profil est obligatoire pour postuler.",
  }),
  coverMessage: z.string().trim().min(20).max(1_000).optional(),
});
export type ApplyToCastingDto = z.infer<typeof applyToCastingSchema>;

export const applicationStatuses = [
  'ENVOYEE',
  'VUE',
  'PRESELECTIONNEE',
  'RETENUE',
  'DECLINEE',
  'RETIREE',
] as const;

export const myApplicationsQuerySchema = z.object({
  status: z.enum(applicationStatuses).optional(),
  take: z.coerce.number().int().min(1).max(100).default(50),
  skip: z.coerce.number().int().min(0).default(0),
});
export type MyApplicationsQueryDto = z.infer<typeof myApplicationsQuerySchema>;

export const castingApplicationsQuerySchema = z.object({
  status: z.enum(applicationStatuses).optional(),
  take: z.coerce.number().int().min(1).max(100).default(50),
  skip: z.coerce.number().int().min(0).default(0),
});
export type CastingApplicationsQueryDto = z.infer<typeof castingApplicationsQuerySchema>;

export const updateApplicationStatusSchema = z.object({
  status: z.enum(['VUE', 'PRESELECTIONNEE', 'RETENUE', 'DECLINEE']),
});
export type UpdateApplicationStatusDto = z.infer<typeof updateApplicationStatusSchema>;

/**
 * Texte exact présenté au modèle avant l'envoi d'une candidature. Il est
 * enregistré avec la candidature, horodaté, pour prouver le consentement.
 */
export const APPLICATION_CONSENT_TEXT =
  "J'autorise cette organisation à consulter mon profil pour ce casting, y compris les tranches d'âge et de taille calculées. Mes mensurations exactes restent chiffrées.";
