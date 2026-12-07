import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { DeleteShortlistButton } from '@/features/discovery/components/DeleteShortlistButton';
import { FavoriteButton } from '@/features/discovery/components/FavoriteButton';
import { ShortlistAdder } from '@/features/discovery/components/ShortlistAdder';
import { CreateShortlistForm } from '@/features/discovery/components/CreateShortlistForm';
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
  primaryButtonClass,
  secondaryButtonClass,
} from '@/shared/lib/ui';
import type {
  DiscoveryModel,
  EntitlementsSummary,
  OwnedOrganization,
  Paginated,
  ShortlistSummary,
} from '@/shared/types/api';

export const metadata: Metadata = { title: 'Profils enregistrés' };

export default async function SavedProfilesPage() {
  const user = await getSessionUser();
  if (!user || user.role !== 'AGENCE') {
    redirect('/dashboard');
  }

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
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Profils enregistrés</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Les favoris et shortlists sont réservés aux agences et recruteurs vérifiés.
          </p>
        </header>
        <Link className={primaryButtonClass} href="/dashboard/organisation">
          Voir mon organisation
        </Link>
      </div>
    );
  }

  let entitlements: EntitlementsSummary | null = null;
  try {
    entitlements = await apiFetch<EntitlementsSummary>('/entitlements/me');
  } catch {
    entitlements = null;
  }
  const canFavorite = entitlements?.entitlements.favorites ?? false;
  const canShortlist = entitlements?.entitlements.shortlists ?? false;

  if (!canFavorite && !canShortlist) {
    return (
      <div className="space-y-6">
        <header>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Profils enregistrés</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Les favoris sont inclus dans la formule Recruteur Pro ; les shortlists dans la formule
            Recruteur Business.
          </p>
        </header>
        <Link className={primaryButtonClass} href="/dashboard/abonnement">
          Voir les formules
        </Link>
      </div>
    );
  }

  let favorites: Paginated<DiscoveryModel> | null = null;
  let favoritesError: string | null = null;
  if (canFavorite) {
    try {
      favorites = await apiFetch<Paginated<DiscoveryModel>>(
        `/discovery/favorites?organizationId=${encodeURIComponent(verifiedOrganization.id)}&take=50`,
      );
    } catch (fetchError) {
      favoritesError =
        fetchError instanceof ApiError
          ? fetchError.message
          : 'Les favoris sont momentanément indisponibles.';
    }
  }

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

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Profils enregistrés</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
          Vos favoris et shortlists sont privés à {verifiedOrganization.name}. Ils ne sont jamais
          visibles par les modèles.
        </p>
      </header>

      {canShortlist ? (
        <section className={cardClass}>
          <h2 className="text-lg font-semibold text-slate-900">Shortlists</h2>
          <p className="mt-1 text-sm text-slate-600">
            Regroupez des profils par casting ou par projet.
          </p>
          <div className="mt-4">
            <CreateShortlistForm organizationId={verifiedOrganization.id} />
          </div>
          {shortlists.length > 0 ? (
            <ul className="mt-4 divide-y divide-slate-100">
              {shortlists.map((shortlist) => (
                <li
                  key={shortlist.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div>
                    <Link
                      className="font-medium text-brand-700 underline"
                      href={`/dashboard/favoris/${shortlist.id}`}
                    >
                      {shortlist.name}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {shortlist.itemCount} profil{shortlist.itemCount > 1 ? 's' : ''}
                    </p>
                  </div>
                  <DeleteShortlistButton shortlistId={shortlist.id} name={shortlist.name} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-slate-500">Aucune shortlist pour le moment.</p>
          )}
        </section>
      ) : null}

      {canFavorite ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-slate-900">Favoris</h2>
            <Link className={secondaryButtonClass} href="/dashboard/decouverte">
              Rechercher des profils
            </Link>
          </div>

          {favoritesError ? (
            <p className={alertErrorClass} role="alert">
              {favoritesError}
            </p>
          ) : null}

          {favorites ? (
            <p className={alertInfoClass}>
              {favorites.total === 0
                ? 'Aucun favori pour le moment.'
                : `${favorites.total} favori${favorites.total > 1 ? 's' : ''}.`}
            </p>
          ) : null}

          {favorites && favorites.items.length > 0 ? (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {favorites.items.map((model) => (
                <article
                  key={model.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                >
                  <div className="aspect-[3/4] bg-slate-100">
                    {model.photos[0] ? (
                      <img
                        src={model.photos[0].url}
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
                  <div className="flex flex-1 flex-col gap-3 p-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-slate-900">
                          {model.displayName}
                        </h3>
                        <span className={`${badgeClass} bg-brand-50 text-brand-800 ring-brand-200`}>
                          {PROFILE_LEVEL_LABELS[model.level]}
                        </span>
                      </div>
                      <p className="text-sm text-slate-500">{model.city}</p>
                    </div>
                    {model.ageBand || model.heightBand || model.availability ? (
                      <div className="flex flex-wrap gap-1.5">
                        {model.ageBand ? (
                          <span
                            className={`${badgeClass} bg-slate-50 text-slate-700 ring-slate-200`}
                          >
                            {AGE_BAND_LABELS[model.ageBand]}
                          </span>
                        ) : null}
                        {model.heightBand ? (
                          <span
                            className={`${badgeClass} bg-slate-50 text-slate-700 ring-slate-200`}
                          >
                            {HEIGHT_BAND_LABELS[model.heightBand]}
                          </span>
                        ) : null}
                        {model.availability ? (
                          <span
                            className={`${badgeClass} bg-emerald-50 text-emerald-800 ring-emerald-200`}
                          >
                            {PROFILE_AVAILABILITY_LABELS[model.availability]}
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                    {model.specialties.length > 0 ? (
                      <p className="text-xs text-slate-500">
                        {model.specialties
                          .map((specialty) => PROFILE_SPECIALTY_LABELS[specialty])
                          .join(' · ')}
                      </p>
                    ) : null}
                    <div className="mt-auto space-y-2">
                      <FavoriteButton
                        profileId={model.id}
                        organizationId={verifiedOrganization.id}
                        initialFavorite
                      />
                      {canShortlist ? (
                        <ShortlistAdder profileId={model.id} shortlists={shortlists} />
                      ) : null}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
