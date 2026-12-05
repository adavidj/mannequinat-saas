import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { ApiError, apiFetch, apiFetchOrNull } from '@/shared/lib/api';
import {
  CASTING_CATEGORY_LABELS,
  CASTING_STATUS_LABELS,
  CASTING_STATUS_STYLES,
  formatDate,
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
  CastingStatus,
  OwnedCasting,
  OwnedOrganization,
  Paginated,
} from '@/shared/types/api';

export const metadata: Metadata = { title: 'Mes castings' };

const STATUS_TABS: Array<{ value: '' | CastingStatus; label: string }> = [
  { value: '', label: 'Tous' },
  { value: 'BROUILLON', label: 'Brouillons' },
  { value: 'EN_VERIFICATION', label: 'En vérification' },
  { value: 'PUBLIE', label: 'Publiés' },
  { value: 'CLOS', label: 'Clos' },
  { value: 'REFUSE', label: 'Refusés' },
];

type MyCastingsPageProps = {
  searchParams: Promise<{ status?: string }>;
};

export default async function MyCastingsPage({ searchParams }: MyCastingsPageProps) {
  const user = await getSessionUser();
  if (!user || user.role !== 'AGENCE') {
    redirect('/dashboard');
  }

  const params = await searchParams;
  const status = STATUS_TABS.some((tab) => tab.value === params.status)
    ? (params.status as CastingStatus | '')
    : '';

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
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Mes castings</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            La publication d’annonces est réservée aux agences et recruteurs vérifiés.
          </p>
        </header>
        <section className={cardClass}>
          <h2 className="text-lg font-semibold text-slate-900">Vérification requise</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            {organizations.length === 0
              ? 'Déclarez votre organisation avec un numéro IFU ou RCCM pour demander la vérification.'
              : 'Votre organisation est en cours de vérification ou a été refusée. Vous pourrez publier des castings dès sa validation.'}
          </p>
          <Link className={`${primaryButtonClass} mt-5`} href="/dashboard/organisation">
            {organizations.length === 0 ? 'Créer mon organisation' : 'Voir mon organisation'}
          </Link>
        </section>
      </div>
    );
  }

  const query = new URLSearchParams();
  if (status) query.set('status', status);
  query.set('take', '100');

  let results: Paginated<OwnedCasting> | null = null;
  let error: string | null = null;
  try {
    results = await apiFetch<Paginated<OwnedCasting>>(
      `/organizations/me/castings?${query.toString()}`,
    );
  } catch (fetchError) {
    error =
      fetchError instanceof ApiError
        ? fetchError.message
        : 'Vos castings sont momentanément indisponibles.';
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Mes castings</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Créez un brouillon, soumettez-le à notre équipe, puis suivez les candidatures. Chaque
            annonce est relue avant publication.
          </p>
        </div>
        <Link className={primaryButtonClass} href="/dashboard/mes-castings/new">
          Créer un casting
        </Link>
      </header>

      <nav className="flex flex-wrap gap-2" aria-label="Filtrer par statut">
        {STATUS_TABS.map((tab) => {
          const href = tab.value
            ? `/dashboard/mes-castings?status=${tab.value}`
            : '/dashboard/mes-castings';
          const active = tab.value === status;
          return (
            <Link
              key={tab.value || 'all'}
              href={href}
              className={`${badgeClass} ${
                active
                  ? 'bg-ink-950 text-ivory-50 ring-ink-950'
                  : 'bg-white text-slate-600 ring-slate-200 hover:ring-gold-400'
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>

      {error ? (
        <p className={alertErrorClass} role="alert">
          {error}
        </p>
      ) : null}

      {results ? (
        <p className={alertInfoClass}>
          {results.total === 0
            ? 'Aucun casting pour ce filtre.'
            : `${results.total} casting${results.total > 1 ? 's' : ''}.`}
        </p>
      ) : null}

      {results && results.items.length > 0 ? (
        <ul className="space-y-4">
          {results.items.map((casting) => (
            <li key={casting.id} className={cardClass}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">{casting.title}</h2>
                  <p className="text-sm text-slate-600">
                    {CASTING_CATEGORY_LABELS[casting.category]} · {casting.city} ·{' '}
                    {casting.applicationCount} candidature
                    {casting.applicationCount > 1 ? 's' : ''}
                  </p>
                  <p className="text-xs text-slate-500">
                    Prestation le {formatDate(casting.eventDate)} · limite de candidature le{' '}
                    {formatDate(casting.applicationDeadline)}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <span className={`${badgeClass} ${CASTING_STATUS_STYLES[casting.status]}`}>
                    {CASTING_STATUS_LABELS[casting.status]}
                  </span>
                  {casting.requiresEnhancedReview ? (
                    <span className={`${badgeClass} bg-amber-50 text-amber-800 ring-amber-200`}>
                      Relecture renforcée
                    </span>
                  ) : null}
                </div>
              </div>

              {casting.rejectionReason ? (
                <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                  Motif du refus : {casting.rejectionReason}
                </p>
              ) : null}

              <div className="mt-4">
                <Link
                  className={secondaryButtonClass}
                  href={`/dashboard/mes-castings/${casting.id}`}
                >
                  Ouvrir l’annonce
                </Link>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
