import { ModerationStatus, Prisma, ProfileVisibility } from '@prisma/client';
import {
  PROFILE_EXTERNAL_LINK_KEYS,
  type AgeBand,
  type HeightBand,
  type ProfileAvailability,
  type ProfileExternalLinks,
  type ProfileSpecialty,
} from '@modelbenin/shared';

import { ObjectStorageService } from '../../storage/object-storage.service';

/** Projection commune à la découverte, aux favoris et aux shortlists. */
export const DISCOVERY_PROFILE_SELECT = {
  id: true,
  displayName: true,
  city: true,
  level: true,
  bio: true,
  ageBand: true,
  heightBand: true,
  specialties: true,
  availability: true,
  externalLinks: true,
  photos: {
    where: {
      moderationStatus: ModerationStatus.APPROVED,
      visibilityConsent: {
        in: [ProfileVisibility.VERIFIED_AGENCIES, ProfileVisibility.PUBLIC],
      },
    },
    orderBy: { createdAt: 'desc' },
    select: { id: true, kind: true, storageKey: true },
  },
} satisfies Prisma.ModelProfileSelect;

export type DiscoveryProfileRecord = Prisma.ModelProfileGetPayload<{
  select: typeof DISCOVERY_PROFILE_SELECT;
}>;

export type DiscoveryItem = {
  id: string;
  displayName: string;
  city: string;
  level: DiscoveryProfileRecord['level'];
  bio: string | null;
  ageBand: AgeBand | null;
  heightBand: HeightBand | null;
  specialties: ProfileSpecialty[];
  availability: ProfileAvailability | null;
  externalLinks: ProfileExternalLinks | null;
  favorite: boolean;
  photos: Array<{
    id: string;
    kind: DiscoveryProfileRecord['photos'][number]['kind'];
    url: string;
    urlExpiresAt: string;
  }>;
};

function safeExternalLinks(value: unknown): ProfileExternalLinks | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }
  const entries = PROFILE_EXTERNAL_LINK_KEYS.flatMap((key) => {
    const candidate = (value as Record<string, unknown>)[key];
    return typeof candidate === 'string' && /^https?:\/\//i.test(candidate)
      ? [[key, candidate] as const]
      : [];
  });
  return entries.length > 0 ? Object.fromEntries(entries) : null;
}

export async function toDiscoveryItem(
  profile: DiscoveryProfileRecord,
  storage: ObjectStorageService,
  favoriteIds: ReadonlySet<string> = new Set(),
): Promise<DiscoveryItem> {
  return {
    id: profile.id,
    displayName: profile.displayName,
    city: profile.city,
    level: profile.level,
    bio: profile.bio,
    ageBand: (profile.ageBand as AgeBand | null) ?? null,
    heightBand: (profile.heightBand as HeightBand | null) ?? null,
    specialties: profile.specialties as ProfileSpecialty[],
    availability: (profile.availability as ProfileAvailability | null) ?? null,
    externalLinks: safeExternalLinks(profile.externalLinks),
    favorite: favoriteIds.has(profile.id),
    photos: await Promise.all(
      profile.photos.map(async (photo) => {
        const signed = await storage.createDownloadUrl(photo.storageKey);
        return {
          id: photo.id,
          kind: photo.kind,
          url: signed.url,
          urlExpiresAt: signed.expiresAt.toISOString(),
        };
      }),
    ),
  };
}
