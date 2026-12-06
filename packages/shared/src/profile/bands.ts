/**
 * Tranches non sensibles dérivées du profil.
 *
 * Les valeurs exactes (date de naissance, taille en centimètres) restent
 * chiffrées. Seules ces tranches sont stockées en clair et indexées pour la
 * recherche : elles ne permettent pas de retrouver une mesure précise.
 */

export const AGE_BANDS = ['18-20', '21-25', '26-30', '31-35', '36+'] as const;
export type AgeBand = (typeof AGE_BANDS)[number];

export const AGE_BAND_LABELS: Record<AgeBand, string> = {
  '18-20': '18 à 20 ans',
  '21-25': '21 à 25 ans',
  '26-30': '26 à 30 ans',
  '31-35': '31 à 35 ans',
  '36+': '36 ans et plus',
};

export const HEIGHT_BANDS = ['<160', '160-169', '170-174', '175-179', '180+'] as const;
export type HeightBand = (typeof HEIGHT_BANDS)[number];

export const HEIGHT_BAND_LABELS: Record<HeightBand, string> = {
  '<160': 'Moins de 160 cm',
  '160-169': '160 à 169 cm',
  '170-174': '170 à 174 cm',
  '175-179': '175 à 179 cm',
  '180+': '180 cm et plus',
};

export const PROFILE_SPECIALTIES = [
  'MODE_EDITORIAL',
  'COMMERCIAL_PUBLICITE',
  'BEAUTE',
  'DEFILE',
  'PHOTO',
  'ECOMMERCE',
  'VIDEO',
] as const;
export type ProfileSpecialty = (typeof PROFILE_SPECIALTIES)[number];

export const PROFILE_SPECIALTY_LABELS: Record<ProfileSpecialty, string> = {
  MODE_EDITORIAL: 'Mode et éditorial',
  COMMERCIAL_PUBLICITE: 'Commercial et publicité',
  BEAUTE: 'Beauté',
  DEFILE: 'Défilé',
  PHOTO: 'Photo',
  ECOMMERCE: 'E-commerce',
  VIDEO: 'Vidéo',
};

export const PROFILE_AVAILABILITIES = ['IMMEDIATE', 'TWO_WEEKS', 'ONE_MONTH', 'ON_REQUEST'] as const;
export type ProfileAvailability = (typeof PROFILE_AVAILABILITIES)[number];

export const PROFILE_AVAILABILITY_LABELS: Record<ProfileAvailability, string> = {
  IMMEDIATE: 'Disponible immédiatement',
  TWO_WEEKS: 'Disponible sous 2 semaines',
  ONE_MONTH: 'Disponible sous 1 mois',
  ON_REQUEST: 'Sur demande',
};

/** Clés autorisées pour les liens externes du profil. */
export const PROFILE_EXTERNAL_LINK_KEYS = ['instagram', 'tiktok', 'website'] as const;
export type ProfileExternalLinkKey = (typeof PROFILE_EXTERNAL_LINK_KEYS)[number];

export type ProfileExternalLinks = Partial<Record<ProfileExternalLinkKey, string>>;

export function deriveAgeBand(age: number): AgeBand {
  if (age <= 20) {
    return '18-20';
  }
  if (age <= 25) {
    return '21-25';
  }
  if (age <= 30) {
    return '26-30';
  }
  if (age <= 35) {
    return '31-35';
  }
  return '36+';
}

export function deriveHeightBand(heightCm: number): HeightBand {
  if (heightCm < 160) {
    return '<160';
  }
  if (heightCm < 170) {
    return '160-169';
  }
  if (heightCm < 175) {
    return '170-174';
  }
  if (heightCm < 180) {
    return '175-179';
  }
  return '180+';
}
