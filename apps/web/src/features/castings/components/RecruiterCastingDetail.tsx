'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { browserApi, browserApiMessage } from '@/shared/lib/browser-api';
import {
  APPLICATION_STATUS_LABELS,
  APPLICATION_STATUS_STYLES,
  CASTING_CATEGORY_LABELS,
  CASTING_STATUS_LABELS,
  CASTING_STATUS_STYLES,
  PROFILE_LEVEL_LABELS,
  REMUNERATION_TYPE_LABELS,
  formatDate,
  formatDateTime,
} from '@/shared/lib/labels';
import {
  alertErrorClass,
  alertSuccessClass,
  alertInfoClass,
  badgeClass,
  cardClass,
  dangerButtonClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '@/shared/lib/ui';
import type { ApplicationStatus, OwnedCasting, RecruiterApplication } from '@/shared/types/api';

type ActionStatus = 'PRESELECTIONNEE' | 'RETENUE' | 'DECLINEE';

const STATUS_ACTIONS: Record<ApplicationStatus, ActionStatus[]> = {
  ENVOYEE: ['PRESELECTIONNEE', 'RETENUE', 'DECLINEE'],
  VUE: ['PRESELECTIONNEE', 'RETENUE', 'DECLINEE'],
  PRESELECTIONNEE: ['RETENUE', 'DECLINEE'],
  RETENUE: ['DECLINEE'],
  DECLINEE: [],
  RETIREE: [],
};

const ACTION_LABELS: Record<ActionStatus, string> = {
  PRESELECTIONNEE: 'Présélectionner',
  RETENUE: 'Retenir',
  DECLINEE: 'Non retenue',
};

export function RecruiterCastingDetail({
  casting: initialCasting,
  applications: initialApplications,
}: {
  casting: OwnedCasting;
  applications: RecruiterApplication[];
}) {
  const router = useRouter();
  const [casting, setCasting] = useState(initialCasting);
  const [applications, setApplications] = useState(initialApplications);
  const [busy, setBusy] = useState(false);
  const [pendingApplicationId, setPendingApplicationId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function runCastingAction(action: 'submit' | 'close') {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await browserApi<OwnedCasting>(
        `/organizations/me/castings/${casting.id}/${action}`,
        { method: 'POST' },
      );
      setCasting(updated);
      setNotice(
        action === 'submit'
          ? 'Votre annonce est envoyée à notre équipe pour vérification.'
          : 'Votre casting est maintenant fermé aux candidatures.',
      );
      router.refresh();
    } catch (actionError) {
      setError(browserApiMessage(actionError));
    } finally {
      setBusy(false);
    }
  }

  async function updateApplicationStatus(application: RecruiterApplication, status: ActionStatus) {
    if (
      status === 'DECLINEE' &&
      !window.confirm(
        `Marquer la candidature de ${application.profile.displayName} comme non retenue ?`,
      )
    ) {
      return;
    }
    setPendingApplicationId(application.id);
    setError(null);
    setNotice(null);
    try {
      const updated = await browserApi<RecruiterApplication>(
        `/organizations/me/castings/${casting.id}/applications/${application.id}/status`,
        { method: 'PATCH', body: JSON.stringify({ status }) },
      );
      setApplications((current) =>
        current.map((item) => (item.id === application.id ? updated : item)),
      );
      setNotice(
        `${application.profile.displayName} · ${APPLICATION_STATUS_LABELS[status]}. Le modèle est notifié.`,
      );
      router.refresh();
    } catch (updateError) {
      setError(browserApiMessage(updateError));
    } finally {
      setPendingApplicationId(null);
    }
  }

  const canEdit = casting.status === 'BROUILLON' || casting.status === 'REFUSE';
  const canSubmit = canEdit;
  const canClose = casting.status === 'PUBLIE';

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{casting.title}</h1>
          <p className="mt-2 text-sm text-slate-600">
            {CASTING_CATEGORY_LABELS[casting.category]} · {casting.city} · publié par{' '}
            {casting.organization.name}
          </p>
        </div>
        <span className={`${badgeClass} ${CASTING_STATUS_STYLES[casting.status]}`}>
          {CASTING_STATUS_LABELS[casting.status]}
        </span>
      </header>

      {error ? (
        <p className={alertErrorClass} role="alert">
          {error}
        </p>
      ) : null}
      {notice ? <p className={alertSuccessClass}>{notice}</p> : null}

      {casting.requiresEnhancedReview ? (
        <p className={alertInfoClass}>
          Cette annonce contient des termes à vérifier
          {casting.flaggedTerms.length > 0 ? ` (${casting.flaggedTerms.join(', ')})` : ''}. La
          relecture par notre équipe est renforcée avant publication.
        </p>
      ) : null}

      {casting.rejectionReason ? (
        <p className={alertErrorClass}>
          Annonce refusée : {casting.rejectionReason}. Corrigez le brouillon puis soumettez-la à
          nouveau.
        </p>
      ) : null}

      <section className={cardClass}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900">Détail de l’annonce</h2>
          <div className="flex flex-wrap gap-2">
            {canSubmit ? (
              <button
                type="button"
                className={primaryButtonClass}
                onClick={() => void runCastingAction('submit')}
                disabled={busy}
              >
                {casting.status === 'REFUSE' ? 'Soumettre à nouveau' : 'Soumettre à vérification'}
              </button>
            ) : null}
            {canClose ? (
              <button
                type="button"
                className={dangerButtonClass}
                onClick={() => void runCastingAction('close')}
                disabled={busy}
              >
                Fermer le casting
              </button>
            ) : null}
            {canEdit ? (
              <Link className={secondaryButtonClass} href="/dashboard/mes-castings">
                Retour à mes castings
              </Link>
            ) : null}
          </div>
        </div>

        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <Info label="Date de prestation" value={formatDate(casting.eventDate)} />
          <Info
            label="Date limite de candidature"
            value={formatDate(casting.applicationDeadline)}
          />
          <Info
            label="Rémunération"
            value={`${REMUNERATION_TYPE_LABELS[casting.remunerationType]} · ${casting.remunerationDetail}`}
          />
          <Info label="Ouvert aux débutants" value={casting.openToBeginners ? 'Oui' : 'Non'} />
          <Info label="Candidatures reçues" value={String(casting.applicationCount)} />
          <Info label="Soumise le" value={formatDateTime(casting.submittedAt)} />
        </dl>

        <div className="mt-4 rounded-lg bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-700 whitespace-pre-line">
          {casting.description}
        </div>

        {casting.criteria ? (
          <div className="mt-4 text-sm text-slate-600">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Critères</p>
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
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900">
            Candidatures ({applications.length})
          </h2>
          <p className="text-xs text-slate-500">
            Chaque consultation et changement de statut est journalisé. Le modèle reçoit une
            notification.
          </p>
        </div>

        {applications.length === 0 ? (
          <p className={cardClass}>Aucune candidature pour le moment.</p>
        ) : (
          <ul className="space-y-4">
            {applications.map((application) => (
              <li key={application.id} className={cardClass}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    {application.profile.photos[0] ? (
                      <img
                        src={application.profile.photos[0].url}
                        alt={`Photo de ${application.profile.displayName}`}
                        width={80}
                        height={64}
                        className="h-20 w-16 rounded-lg object-cover"
                      />
                    ) : (
                      <div className="flex h-20 w-16 items-center justify-center rounded-lg bg-slate-100 text-[10px] text-slate-500">
                        Sans photo
                      </div>
                    )}
                    <div>
                      <p className="text-base font-semibold text-slate-900">
                        {application.profile.displayName}
                      </p>
                      <p className="text-sm text-slate-600">
                        {application.profile.city} ·{' '}
                        {PROFILE_LEVEL_LABELS[application.profile.level]}
                      </p>
                      <p className="text-xs text-slate-500">
                        Candidature du {formatDateTime(application.createdAt)}
                      </p>
                      <p className="text-xs text-slate-500">
                        Consentement donné le {formatDateTime(application.consentAt)}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`${badgeClass} ${APPLICATION_STATUS_STYLES[application.status]}`}
                  >
                    {APPLICATION_STATUS_LABELS[application.status]}
                  </span>
                </div>

                {application.profile.bio ? (
                  <p className="mt-3 line-clamp-3 text-sm leading-6 text-slate-600">
                    {application.profile.bio}
                  </p>
                ) : null}

                {application.coverMessage ? (
                  <p className="mt-3 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700">
                    {application.coverMessage}
                  </p>
                ) : null}

                {STATUS_ACTIONS[application.status].length > 0 ? (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {STATUS_ACTIONS[application.status].map((target) => (
                      <button
                        key={target}
                        type="button"
                        className={target === 'DECLINEE' ? dangerButtonClass : secondaryButtonClass}
                        onClick={() => void updateApplicationStatus(application, target)}
                        disabled={pendingApplicationId === application.id}
                      >
                        {ACTION_LABELS[target]}
                      </button>
                    ))}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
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
