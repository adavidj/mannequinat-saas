import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { ContactModelButton } from '@/features/discovery/components/ContactModelButton';
import { FavoriteButton } from '@/features/discovery/components/FavoriteButton';
import { ShortlistAdder } from '@/features/discovery/components/ShortlistAdder';
import { ApiError, apiFetch, apiFetchOrNull } from '@/shared/lib/api';
import {
  AGE_BAND_LABELS,
  HEIGHT_BAND_LABELS,
  PROFILE_AVAILABILITY_LABELS,
  PROFILE_LEVEL_LABELS,
  PROFILE_SPECIALTY_LABELS,
} from '@/shared/lib/labels';
import { getSessionUser } from '@/shared/lib/session';
import {
  alertErrorClass,
  alertInfoClass,
  badgeClass,
  cardClass,
  hintTextClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '@/shared/lib/ui';
import type {
  AgeBand,
  DiscoveryModel,
  EntitlementsSummary,
  HeightBand,
  OwnedOrganization,
  Paginated,
  ProfileAvailability,
  ProfileSpecialty,
  ShortlistSummary,
} from '@/shared/types/api';

export const metadata: Metadata = { title: 'Découverte' };

const PAGE_SIZE = 12;

const AGE_BANDS = Object.keys(AGE_BAND_LABELS) as AgeBand[];
const HEIGHT_BANDS = Object.keys(HEIGHT_BAND_LABELS) as HeightBand[];
const SPECIALTIES = Object.keys(PROFILE_SPECIALTY_LABELS) as ProfileSpecialty[];
const AVAILABILITIES = Object.keys(PROFILE_AVAILABILITY_LABELS) as ProfileAvailability[];

type DiscoveryFilters = {
  city: string;
  level: string;
  ageBand: string;
  heightBand: string;
  specialty: string;
  availability: string;
  q: string;
};

type DiscoveryPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function readParam(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === 'string' ? raw.trim() : '';
}

function pick<T extends string>(value: string, allowed: readonly T[]): T | '' {
  return (allowed as readonly string[]).includes(value) ? (value as T) : '';
}

export default async function DiscoveryPage({ searchParams }: DiscoveryPageProps) {
  const user = await getSessionUser();
  if (!user || user.role !== 'AGENCE') {
    redirect('/dashboard');
  }

  const params = await searchParams;
  const filters: DiscoveryFilters = {
    city: readParam(params.city),
    level: pick(readParam(params.level), ['DEBUTANT', 'CONFIRME']),
    ageBand: pick(readParam(params.ageBand), AGE_BANDS),
    heightBand: pick(readParam(params.heightBand), HEIGHT_BANDS),
    specialty: pick(readParam(params.specialty), SPECIALTIES),
    availability: pick(readParam(params.availability), AVAILABILITIES),
    q: readParam(params.q),
  };
  const skip = Math.max(0, Number(readParam(params.skip) ?? 0) || 0);

  const organizations = (await apiFetchOrNull<OwnedOrganization[]>('/organizations/me')) ?? [];
  const verifiedOrganization = organizations.find(
    (organization) =>
      organization.verificationStatus === 'VERIFIED' &&
      (organization.type === 'AGENCY' || organization.type === 'RECRUITER'),
  );

  if (!verifiedOrganization) {
    return (
      <div className="space-y-6">
        <header>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Découverte</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            La découverte est réservée aux agences et recruteurs dont l’organisation a été vérifiée
            par notre équipe.
          </p>
        </header>
        <section className={cardClass}>
          <h2 className="text-lg font-semibold text-slate-900">Vérification requise</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            {organizations.length === 0
              ? 'Déclarez votre organisation avec un numéro IFU ou RCCM pour demander la vérification.'
              : 'Votre organisation est en cours de vérification ou a été refusée. Vous pourrez accéder à la découverte dès sa validation.'}
          </p>
          <Link className={`${primaryButtonClass} mt-5`} href="/dashboard/organisation">
            {organizations.length === 0 ? 'Créer mon organisation' : 'Voir mon organisation'}
          </Link>
        </section>
      </div>
    );
  }

  let entitlements: EntitlementsSummary | null = null;
  try {
    entitlements = await apiFetch<EntitlementsSummary>('/entitlements/me');
  } catch {
    entitlements = null;
  }
  const canUseAdvancedFilters = entitlements?.entitlements.advancedFilters ?? false;
  const canFavorite = entitlements?.entitlements.favorites ?? false;
  const canShortlist = entitlements?.entitlements.shortlists ?? false;

  let shortlists: ShortlistSummary[] = [];
  if (canShortlist) {
    try {
      shortlists = await apiFetch<ShortlistSummary[]>(
        `/discovery/shortlists?organizationId=${encodeURIComponent(verifiedOrganization.id)}`,
      );
    } catch {
      shortlists = [];
    }
  }

  const advancedRequested = Boolean(
    filters.ageBand || filters.heightBand || filters.specialty || filters.availability,
  );
  const advancedIgnored = advancedRequested && !canUseAdvancedFilters;

  const query = new URLSearchParams({ organizationId: verifiedOrganization.id });
  if (filters.city) {
    query.set('city', filters.city);
  }
  if (filters.level) {
    query.set('level', filters.level);
  }
  if (filters.q) {
    query.set('q', filters.q);
  }
  if (canUseAdvancedFilters) {
    if (filters.ageBand) {
      query.set('ageBand', filters.ageBand);
    }
    if (filters.heightBand) {
      query.set('heightBand', filters.heightBand);
    }
    if (filters.specialty) {
      query.set('specialty', filters.specialty);
    }
    if (filters.availability) {
      query.set('availability', filters.availability);
    }
  }
  query.set('take', String(PAGE_SIZE));
  query.set('skip', String(skip));

  let results: Paginated<DiscoveryModel> | null = null;
  let error: string | null = null;
  try {
    results = await apiFetch<Paginated<DiscoveryModel>>(`/discovery/models?${query.toString()}`);
  } catch (fetchError) {
    error =
      fetchError instanceof ApiError
        ? fetchError.message
        : 'La découverte est momentanément indisponible.';
  }

  const buildPageHref = (nextSkip: number): string => {
    const next = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value) {
        next.set(key, value);
      }
    }
    if (nextSkip > 0) {
      next.set('skip', String(nextSkip));
    }
    const suffix = next.toString();
    return suffix ? `/dashboard/decouverte?${suffix}` : '/dashboard/decouverte';
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Découverte</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Profils ayant accepté d’être visibles par les agences vérifiées. Seules des tranches
            d’âge et de taille sont affichées : les mensurations exactes restent chiffrées.
          </p>
        </div>
        <span className={`${badgeClass} bg-emerald-50 text-emerald-800 ring-emerald-200`}>
          {verifiedOrganization.name} vérifiée
        </span>
      </header>

      <section className={cardClass}>
        <form className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" action="/dashboard/decouverte">
          <div>
            <label className={labelClass} htmlFor="q">
              Nom
            </label>
            <input
              id="q"
              name="q"
              defaultValue={filters.q}
              className={inputClass}
              placeholder="Nom d’artiste"
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="city">
              Ville
            </label>
            <input
              id="city"
              name="city"
              defaultValue={filters.city}
              className={inputClass}
              placeholder="Cotonou"
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="level">
              Niveau
            </label>
            <select id="level" name="level" defaultValue={filters.level} className={inputClass}>
              <option value="">Tous les niveaux</option>
              <option value="DEBUTANT">Débutant</option>
              <option value="CONFIRME">Confirmé</option>
            </select>
          </div>
          {canUseAdvancedFilters ? (
            <>
              <div>
                <label className={labelClass} htmlFor="ageBand">
                  Tranche d’âge
                </label>
                <select
                  id="ageBand"
                  name="ageBand"
                  defaultValue={filters.ageBand}
                  className={inputClass}
                >
                  <option value="">Tous les âges</option>
                  {AGE_BANDS.map((band) => (
                    <option key={band} value={band}>
                      {AGE_BAND_LABELS[band]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass} htmlFor="heightBand">
                  Tranche de taille
                </label>
                <select
                  id="heightBand"
                  name="heightBand"
                  defaultValue={filters.heightBand}
                  className={inputClass}
                >
                  <option value="">Toutes les tailles</option>
                  {HEIGHT_BANDS.map((band) => (
                    <option key={band} value={band}>
                      {HEIGHT_BAND_LABELS[band]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass} htmlFor="specialty">
                  Spécialité
                </label>
                <select
                  id="specialty"
                  name="specialty"
                  defaultValue={filters.specialty}
                  className={inputClass}
                >
                  <option value="">Toutes les spécialités</option>
                  {SPECIALTIES.map((specialty) => (
                    <option key={specialty} value={specialty}>
                      {PROFILE_SPECIALTY_LABELS[specialty]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass} htmlFor="availability">
                  Disponibilité
                </label>
                <select
                  id="availability"
                  name="availability"
                  defaultValue={filters.availability}
                  className={inputClass}
                >
                  <option value="">Toutes disponibilités</option>
                  {AVAILABILITIES.map((availability) => (
                    <option key={availability} value={availability}>
                      {PROFILE_AVAILABILITY_LABELS[availability]}
                    </option>
                  ))}
                </select>
              </div>
            </>
          ) : null}
          <div className="flex items-end gap-2">
            <button type="submit" className={primaryButtonClass}>
              Rechercher
            </button>
            <Link className={secondaryButtonClass} href="/dashboard/decouverte">
              Réinitialiser
            </Link>
          </div>
        </form>
        {!canUseAdvancedFilters ? (
          <p className={`${hintTextClass} mt-4`}>
            Les filtres par tranche d’âge, de taille, spécialité et disponibilité sont inclus dans
            la formule Recruteur Business.{' '}
            <Link className="font-medium underline" href="/dashboard/abonnement">
              Voir les formules
            </Link>
          </p>
        ) : null}
      </section>

      {advancedIgnored ? (
        <p className={alertInfoClass}>
          Les filtres avancés ne sont pas inclus dans votre formule actuelle. Ils ont été ignorés.
        </p>
      ) : null}

      {error ? (
        <p className={alertErrorClass} role="alert">
          {error}
        </p>
      ) : null}

      {results ? (
        <p className={alertInfoClass}>
          {results.total === 0
            ? 'Aucun profil ne correspond à ces critères.'
            : `${results.total} profil${results.total > 1 ? 's' : ''} correspondant${results.total > 1 ? 's' : ''}.`}
        </p>
      ) : null}

      {results && results.items.length > 0 ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {results.items.map((model) => (
            <DiscoveryCard
              key={model.id}
              model={model}
              organizationId={verifiedOrganization.id}
              canFavorite={canFavorite}
              canShortlist={canShortlist}
              shortlists={shortlists}
            />
          ))}
        </div>
      ) : results && results.items.length === 0 && (canFavorite || canShortlist) ? (
        <Link className={secondaryButtonClass} href="/dashboard/favoris">
          Voir mes profils enregistrés
        </Link>
      ) : null}

      {results && (skip > 0 || results.items.length === PAGE_SIZE) ? (
        <nav className="flex items-center justify-between gap-3" aria-label="Pagination">
          {skip > 0 ? (
            <Link
              className={secondaryButtonClass}
              href={buildPageHref(Math.max(0, skip - PAGE_SIZE))}
            >
              Précédent
            </Link>
          ) : (
            <span />
          )}
          {results.items.length === PAGE_SIZE ? (
            <Link className={secondaryButtonClass} href={buildPageHref(skip + PAGE_SIZE)}>
              Suivant
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}

type DiscoveryCardProps = {
  model: DiscoveryModel;
  organizationId: string;
  canFavorite: boolean;
  canShortlist: boolean;
  shortlists: ShortlistSummary[];
};

function DiscoveryCard({
  model,
  organizationId,
  canFavorite,
  canShortlist,
  shortlists,
}: DiscoveryCardProps) {
  const [mainPhoto, ...otherPhotos] = model.photos;

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Photos privées servies par une URL S3 signée de courte durée : elles ne
          passent volontairement pas par l'optimiseur `next/image`, qui les
          mettrait en cache côté serveur et les exposerait après expiration. */}
      <div className="aspect-[3/4] bg-slate-100">
        {mainPhoto ? (
          <img
            src={mainPhoto.url}
            alt={`Photo de ${model.displayName}`}
            width={480}
            height={640}
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full items-center justify-center p-6 text-center text-sm text-slate-500">
            Aucune photo approuvée
          </div>
        )}
      </div>

      {otherPhotos.length > 0 ? (
        <div className="flex gap-1 px-1 pt-1">
          {otherPhotos.slice(0, 2).map((photo) => (
            <img
              key={photo.id}
              src={photo.url}
              alt=""
              width={48}
              height={56}
              className="h-14 w-12 rounded object-cover"
              loading="lazy"
            />
          ))}
        </div>
      ) : null}

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-slate-900">{model.displayName}</h2>
            <span className={`${badgeClass} bg-brand-50 text-brand-800 ring-brand-200`}>
              {PROFILE_LEVEL_LABELS[model.level]}
            </span>
          </div>
          <p className="text-sm text-slate-500">{model.city}</p>
        </div>

        {model.ageBand || model.heightBand || model.availability ? (
          <div className="flex flex-wrap gap-1.5">
            {model.ageBand ? (
              <span className={`${badgeClass} bg-slate-50 text-slate-700 ring-slate-200`}>
                {AGE_BAND_LABELS[model.ageBand]}
              </span>
            ) : null}
            {model.heightBand ? (
              <span className={`${badgeClass} bg-slate-50 text-slate-700 ring-slate-200`}>
                {HEIGHT_BAND_LABELS[model.heightBand]}
              </span>
            ) : null}
            {model.availability ? (
              <span className={`${badgeClass} bg-emerald-50 text-emerald-800 ring-emerald-200`}>
                {PROFILE_AVAILABILITY_LABELS[model.availability]}
              </span>
            ) : null}
          </div>
        ) : null}

        {model.specialties.length > 0 ? (
          <p className="text-xs text-slate-500">
            {model.specialties.map((specialty) => PROFILE_SPECIALTY_LABELS[specialty]).join(' · ')}
          </p>
        ) : null}

        {model.bio ? (
          <p className="line-clamp-4 text-sm leading-6 text-slate-600">{model.bio}</p>
        ) : null}

        {model.externalLinks &&
        (model.externalLinks.instagram ||
          model.externalLinks.tiktok ||
          model.externalLinks.website) ? (
          <div className="flex flex-wrap gap-3 text-xs">
            {model.externalLinks.instagram ? (
              <a
                className="font-medium text-brand-700 underline"
                href={model.externalLinks.instagram}
                target="_blank"
                rel="noopener noreferrer nofollow"
              >
                Instagram
              </a>
            ) : null}
            {model.externalLinks.tiktok ? (
              <a
                className="font-medium text-brand-700 underline"
                href={model.externalLinks.tiktok}
                target="_blank"
                rel="noopener noreferrer nofollow"
              >
                TikTok
              </a>
            ) : null}
            {model.externalLinks.website ? (
              <a
                className="font-medium text-brand-700 underline"
                href={model.externalLinks.website}
                target="_blank"
                rel="noopener noreferrer nofollow"
              >
                Site web
              </a>
            ) : null}
          </div>
        ) : null}

        <div className="mt-auto space-y-2">
          <ContactModelButton profileId={model.id} />
          {canFavorite ? (
            <FavoriteButton
              profileId={model.id}
              organizationId={organizationId}
              initialFavorite={model.favorite}
            />
          ) : null}
          {canShortlist ? <ShortlistAdder profileId={model.id} shortlists={shortlists} /> : null}
        </div>
      </div>
    </article>
  );
}
