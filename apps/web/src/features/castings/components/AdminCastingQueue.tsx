'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { browserApi, browserApiMessage } from '@/shared/lib/browser-api';
import {
  CASTING_CATEGORY_LABELS,
  CASTING_STATUS_LABELS,
  CASTING_STATUS_STYLES,
  REMUNERATION_TYPE_LABELS,
  formatDate,
  formatDateTime,
} from '@/shared/lib/labels';
import {
  alertErrorClass,
  alertSuccessClass,
  badgeClass,
  cardClass,
  dangerButtonClass,
  primaryButtonClass,
} from '@/shared/lib/ui';
import type { OwnedCasting } from '@/shared/types/api';

export function AdminCastingQueue({ initialCastings }: { initialCastings: OwnedCasting[] }) {
  const router = useRouter();
  const [castings, setCastings] = useState(initialCastings);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function publish(casting: OwnedCasting) {
    setPendingId(casting.id);
    setError(null);
    setNotice(null);
    try {
      await browserApi(`/admin/castings/${casting.id}/review`, {
        method: 'PATCH',
        body: JSON.stringify({ decision: 'PUBLIE' }),
      });
      setCastings((current) => current.filter((item) => item.id !== casting.id));
      setNotice(`« ${casting.title} » est publié. Le recruteur est notifié.`);
      router.refresh();
    } catch (reviewError) {
      setError(browserApiMessage(reviewError));
    } finally {
      setPendingId(null);
    }
  }

  async function reject(casting: OwnedCasting) {
    const reason = window.prompt(
      `Motif du refus de « ${casting.title} » (10 caractères minimum) :`,
      '',
    );
    if (reason === null) {
      return;
    }
    const trimmed = reason.trim();
    if (trimmed.length < 10) {
      setError('Le motif de refus doit contenir au moins 10 caractères.');
      return;
    }
    setPendingId(casting.id);
    setError(null);
    setNotice(null);
    try {
      await browserApi(`/admin/castings/${casting.id}/review`, {
        method: 'PATCH',
        body: JSON.stringify({ decision: 'REFUSE', rejectionReason: trimmed }),
      });
      setCastings((current) => current.filter((item) => item.id !== casting.id));
      setNotice(`« ${casting.title} » a été refusé. Le recruteur est notifié avec le motif.`);
      router.refresh();
    } catch (reviewError) {
      setError(browserApiMessage(reviewError));
    } finally {
      setPendingId(null);
    }
  }

  return (
    <div className="space-y-4">
      {error ? (
        <p className={alertErrorClass} role="alert">
          {error}
        </p>
      ) : null}
      {notice ? <p className={alertSuccessClass}>{notice}</p> : null}

      {castings.length === 0 ? (
        <p className={cardClass}>Aucune annonce en attente de vérification.</p>
      ) : (
        <ul className="space-y-4">
          {castings.map((casting) => (
            <li key={casting.id} className={cardClass}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">{casting.title}</h2>
                  <p className="text-sm text-slate-600">
                    {casting.organization.name} · {CASTING_CATEGORY_LABELS[casting.category]} ·{' '}
                    {casting.city}
                  </p>
                  <p className="text-xs text-slate-500">
                    Soumise le {formatDateTime(casting.submittedAt)}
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

              <div className="mt-4 rounded-lg bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-700 whitespace-pre-line">
                {casting.description}
              </div>

              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-lg bg-slate-50 px-3 py-2">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Prestation
                  </dt>
                  <dd className="mt-1 text-slate-900">{formatDate(casting.eventDate)}</dd>
                </div>
                <div className="rounded-lg bg-slate-50 px-3 py-2">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Limite de candidature
                  </dt>
                  <dd className="mt-1 text-slate-900">
                    {formatDate(casting.applicationDeadline)}
                  </dd>
                </div>
                <div className="rounded-lg bg-slate-50 px-3 py-2">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Rémunération
                  </dt>
                  <dd className="mt-1 text-slate-900">
                    {REMUNERATION_TYPE_LABELS[casting.remunerationType]}
                    <span className="block text-xs text-slate-600">
                      {casting.remunerationDetail}
                    </span>
                  </dd>
                </div>
                <div className="rounded-lg bg-slate-50 px-3 py-2">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Débutants
                  </dt>
                  <dd className="mt-1 text-slate-900">
                    {casting.openToBeginners ? 'Ouvert' : 'Non ouvert'}
                  </dd>
                </div>
              </dl>

              {casting.flaggedTerms.length > 0 ? (
                <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 ring-1 ring-inset ring-amber-200">
                  Termes détectés : {casting.flaggedTerms.join(', ')}. Vérifiez qu’aucune somme
                  n’est demandée au modèle.
                </p>
              ) : null}

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  className={primaryButtonClass}
                  onClick={() => void publish(casting)}
                  disabled={pendingId === casting.id}
                >
                  Publier
                </button>
                <button
                  type="button"
                  className={dangerButtonClass}
                  onClick={() => void reject(casting)}
                  disabled={pendingId === casting.id}
                >
                  Refuser
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
