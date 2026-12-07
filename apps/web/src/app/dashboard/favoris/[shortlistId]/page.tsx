import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { ContactModelButton } from '@/features/discovery/components/ContactModelButton';
import { RemoveShortlistItemButton } from '@/features/discovery/components/RemoveShortlistItemButton';
import { ApiError, apiFetch, apiFetchOrNull } from '@/shared/lib/api';
import {
  AGE_BAND_LABELS,
  HEIGHT_BAND_LABELS,
  PROFILE_AVAILABILITY_LABELS,
  PROFILE_LEVEL_LABELS,
  PROFILE_SPECIALTY_LABELS,
  formatDate,
} from '@/shared/lib/labels';
import { getSessionUser } from '@/shared/lib/session';
import { alertErrorClass, badgeClass, cardClass, secondaryButtonClass } from '@/shared/lib/ui';
import type { EntitlementsSummary, OwnedOrganization, ShortlistDetail } from '@/shared/types/api';

export const metadata: Metadata = { title: 'Shortlist' };

type ShortlistPageProps = {
  params: Promise<{ shortlistId: string }>;
};

export default async function ShortlistPage({ params }: ShortlistPageProps) {
  const user = await getSessionUser();
  if (!user || user.role !== 'AGENCE') {
    redirect('/dashboard');
  }

  const { shortlistId } = await params;
  const organizations = (await apiFetchOrNull<OwnedOrganization[]>('/organizations/me')) ?? [];
  const verifiedOrganization = organizations.find(
    (organization) =>
      organization.verificationStatus === 'VERIFIED' &&
      (organization.type === 'AGENCY' || organization.type === 'RECRUITER'),
  );
  if (!verifiedOrganization) {
    redirect('/dashboard/organisation');
  }

  let entitlements: EntitlementsSummary | null = null;
  try {
    entitlements = await apiFetch<EntitlementsSummary>('/entitlements/me');
  } catch {
    entitlements = null;
  }
  if (!entitlements?.entitlements.shortlists) {
    redirect('/dashboard/favoris');
  }

  let shortlist: ShortlistDetail;
  try {
    shortlist = await apiFetch<ShortlistDetail>(
      `/discovery/shortlists/${shortlistId}?organizationId=${encodeURIComponent(verifiedOrganization.id)}`,
    );
  } catch (error) {
    if (error instanceof ApiError && (error.status === 403 || error.status === 404)) {
      notFound();
    }
    throw error;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <header>
          <p className="text-xs uppercase tracking-wide text-slate-500">Shortlist</p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{shortlist.name}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {shortlist.itemCount} profil{shortlist.itemCount > 1 ? 's' : ''} · privée à{' '}
            {verifiedOrganization.name}
          </p>
        </header>
        <Link className={secondaryButtonClass} href="/dashboard/favoris">
          Retour aux profils enregistrés
        </Link>
      </div>

      {shortlist.items.length === 0 ? (
        <p className={alertErrorClass}>Cette shortlist est vide.</p>
      ) : (
        <div className="space-y-4">
          {shortlist.items.map((item) => (
            <article key={item.id} className={`${cardClass} flex flex-col gap-4 sm:flex-row`}>
              <div className="h-40 w-32 shrink-0 overflow-hidden rounded-xl bg-slate-100">
                {item.profile.photos[0] ? (
                  <img
                    src={item.profile.photos[0].url}
                    alt={`Photo de ${item.profile.displayName}`}
                    width={480}
                    height={640}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center p-3 text-center text-xs text-slate-500">
                    Aucune photo
                  </div>
                )}
              </div>
              <div className="flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold text-slate-900">
                    {item.profile.displayName}
                  </h2>
                  <span className={`${badgeClass} bg-brand-50 text-brand-800 ring-brand-200`}>
                    {PROFILE_LEVEL_LABELS[item.profile.level]}
                  </span>
                  <span className={`${badgeClass} bg-slate-50 text-slate-700 ring-slate-200`}>
                    {item.profile.city}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {item.profile.ageBand ? (
                    <span className={`${badgeClass} bg-slate-50 text-slate-700 ring-slate-200`}>
                      {AGE_BAND_LABELS[item.profile.ageBand]}
                    </span>
                  ) : null}
                  {item.profile.heightBand ? (
                    <span className={`${badgeClass} bg-slate-50 text-slate-700 ring-slate-200`}>
                      {HEIGHT_BAND_LABELS[item.profile.heightBand]}
                    </span>
                  ) : null}
                  {item.profile.availability ? (
                    <span
                      className={`${badgeClass} bg-emerald-50 text-emerald-800 ring-emerald-200`}
                    >
                      {PROFILE_AVAILABILITY_LABELS[item.profile.availability]}
                    </span>
                  ) : null}
                </div>
                {item.profile.specialties.length > 0 ? (
                  <p className="text-xs text-slate-500">
                    {item.profile.specialties
                      .map((specialty) => PROFILE_SPECIALTY_LABELS[specialty])
                      .join(' · ')}
                  </p>
                ) : null}
                {item.note ? (
                  <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                    {item.note}
                  </p>
                ) : null}
                <p className="text-xs text-slate-500">Ajouté le {formatDate(item.createdAt)}</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <ContactModelButton profileId={item.profile.id} />
                  <RemoveShortlistItemButton
                    shortlistId={shortlist.id}
                    profileId={item.profile.id}
                    displayName={item.profile.displayName}
                  />
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
