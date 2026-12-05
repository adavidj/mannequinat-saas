import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { ApplyToCastingForm } from '@/features/castings/components/ApplyToCastingForm';
import { ApiError, apiFetch } from '@/shared/lib/api';
import {
  CASTING_CATEGORY_LABELS,
  CASTING_STATUS_LABELS,
  CASTING_STATUS_STYLES,
  PROFILE_LEVEL_LABELS,
  REMUNERATION_TYPE_LABELS,
  formatDate,
} from '@/shared/lib/labels';
import { getSessionUser } from '@/shared/lib/session';
import {
  alertErrorClass,
  badgeClass,
  cardClass,
  secondaryButtonClass,
} from '@/shared/lib/ui';
import type { CastingDetail } from '@/shared/types/api';

export const metadata: Metadata = { title: 'Détail du casting' };

type CastingDetailPageProps = {
  params: Promise<{ castingId: string }>;
};

export default async function CastingDetailPage({ params }: CastingDetailPageProps) {
  const user = await getSessionUser();
  if (!user || user.role !== 'MODELE') {
    redirect('/dashboard');
  }

  const { castingId } = await params;

  let casting: CastingDetail;
  try {
    casting = await apiFetch<CastingDetail>(`/castings/${castingId}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      notFound();
    }
    return (
      <div className="space-y-4">
        <p className={alertErrorClass} role="alert">
          {error instanceof ApiError
            ? error.message
            : 'Ce casting est momentanément indisponible.'}
        </p>
        <Link className={secondaryButtonClass} href="/dashboard/castings">
          Retour aux castings
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link className="text-xs font-semibold uppercase tracking-widest text-brand-700" href="/dashboard/castings">
          ← Tous les castings
        </Link>
      </div>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{casting.title}</h1>
          <p className="mt-2 text-sm text-slate-600">
            {CASTING_CATEGORY_LABELS[casting.category]} · {casting.city} ·{' '}
            {casting.organization.name}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className={`${badgeClass} ${CASTING_STATUS_STYLES[casting.status]}`}>
            {CASTING_STATUS_LABELS[casting.status]}
          </span>
          {casting.openToBeginners ? (
            <span className={`${badgeClass} bg-emerald-50 text-emerald-800 ring-emerald-200`}>
              Ouvert aux débutants
            </span>
          ) : null}
        </div>
      </header>

      <section className={cardClass}>
        <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <Info label="Date de prestation" value={formatDate(casting.eventDate)} />
          <Info
            label="Date limite de candidature"
            value={formatDate(casting.applicationDeadline)}
          />
          <Info
            label="Rémunération"
            value={`${REMUNERATION_TYPE_LABELS[casting.remunerationType]} · ${casting.remunerationDetail}`}
          />
          <Info label="Candidatures reçues" value={String(casting.applicationCount)} />
          <Info label="Publié le" value={formatDate(casting.publishedAt)} />
          <Info label="Organisation" value={casting.organization.name} />
        </dl>

        <div className="mt-5 whitespace-pre-line text-sm leading-7 text-slate-700">
          {casting.description}
        </div>

        {casting.criteria ? (
          <div className="mt-5 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-700">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Critères de l’annonce
            </p>
            <p className="mt-1">
              {[
                casting.criteria.city,
                casting.criteria.specialty,
                casting.criteria.ageBand ? `${casting.criteria.ageBand} ans` : null,
                casting.criteria.heightBand ? `${casting.criteria.heightBand} cm` : null,
                casting.criteria.experience
                  ? PROFILE_LEVEL_LABELS[casting.criteria.experience]
                  : null,
                casting.criteria.availability,
              ]
                .filter(Boolean)
                .join(' · ') || 'Aucun critère particulier.'}
            </p>
          </div>
        ) : null}

        <p className="mt-5 rounded-xl bg-sky-50 px-4 py-3 text-xs leading-6 text-sky-900 ring-1 ring-inset ring-sky-200">
          ModelBénin ne garantit pas un recrutement. Aucun frais ne doit être demandé pour
          postuler : signalez toute annonce qui réclame de l’argent.
        </p>
      </section>

      <ApplyToCastingForm
        castingId={casting.id}
        canApply={casting.canApply}
        blockedReason={casting.applyBlockedReason}
        hasApplied={casting.hasApplied}
        applicationStatus={casting.applicationStatus}
      />
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-slate-50 px-3 py-2">
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-1 text-slate-900">{value}</dd>
    </div>
  );
}
