'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { browserApi, browserApiMessage } from '@/shared/lib/browser-api';
import {
  APPLICATION_STATUS_LABELS,
  APPLICATION_STATUS_STYLES,
  CASTING_STATUS_LABELS,
  formatDate,
  formatDateTime,
} from '@/shared/lib/labels';
import {
  alertErrorClass,
  badgeClass,
  cardClass,
  dangerButtonClass,
  inputClass,
  labelClass,
  secondaryButtonClass,
} from '@/shared/lib/ui';
import type { ApplicationStatus, OwnedApplication } from '@/shared/types/api';

const FILTERS: Array<{ value: '' | ApplicationStatus; label: string }> = [
  { value: '', label: 'Toutes' },
  { value: 'ENVOYEE', label: 'Envoyées' },
  { value: 'VUE', label: 'Vues' },
  { value: 'PRESELECTIONNEE', label: 'Présélectionnées' },
  { value: 'RETENUE', label: 'Retenues' },
  { value: 'DECLINEE', label: 'Non retenues' },
  { value: 'RETIREE', label: 'Retirées' },
];

export function MyApplicationsList({ initial }: { initial: OwnedApplication[] }) {
  const router = useRouter();
  const [applications, setApplications] = useState(initial);
  const [status, setStatus] = useState<'' | ApplicationStatus>('');
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const visible = status
    ? applications.filter((application) => application.status === status)
    : applications;

  async function withdraw(application: OwnedApplication) {
    if (
      !window.confirm(
        `Retirer votre candidature pour « ${application.casting.title} » ? Cette action est définitive.`,
      )
    ) {
      return;
    }
    setPendingId(application.id);
    setError(null);
    setNotice(null);
    try {
      await browserApi(`/applications/${application.id}/withdraw`, { method: 'POST' });
      setApplications((current) =>
        current.map((item) =>
          item.id === application.id ? { ...item, status: 'RETIREE', withdrawnAt: new Date().toISOString() } : item,
        ),
      );
      setNotice(`Votre candidature pour « ${application.casting.title} » a été retirée.`);
      router.refresh();
    } catch (withdrawError) {
      setError(browserApiMessage(withdrawError));
    } finally {
      setPendingId(null);
    }
  }

  return (
    <div className="space-y-5">
      {error ? (
        <p className={alertErrorClass} role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800 ring-1 ring-inset ring-emerald-200">
          {notice}
        </p>
      ) : null}

      <section className={cardClass}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="w-full max-w-xs">
            <label className={labelClass} htmlFor="status">
              Filtrer par statut
            </label>
            <select
              id="status"
              className={inputClass}
              value={status}
              onChange={(event) => setStatus(event.target.value as '' | ApplicationStatus)}
            >
              {FILTERS.map((filter) => (
                <option key={filter.value} value={filter.value}>
                  {filter.label}
                </option>
              ))}
            </select>
          </div>
          <p className="text-sm text-slate-600">
            {visible.length} candidature{visible.length > 1 ? 's' : ''}
            {status ? ` · ${APPLICATION_STATUS_LABELS[status]}` : ''}
          </p>
        </div>
      </section>

      {visible.length === 0 ? (
        <p className={cardClass}>
          Aucune candidature pour ce filtre. Les castings publiés sont accessibles depuis{' '}
          <Link className="font-semibold text-brand-700 underline" href="/dashboard/castings">
            la liste des castings
          </Link>
          .
        </p>
      ) : (
        <ul className="space-y-4">
          {visible.map((application) => (
            <li key={application.id} className={cardClass}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    {application.casting.title}
                  </h2>
                  <p className="text-sm text-slate-600">
                    {application.casting.organization.name} · {application.casting.city}
                  </p>
                  <p className="text-xs text-slate-500">
                    Prestation le {formatDate(application.casting.eventDate)} · candidature
                    envoyée le {formatDateTime(application.createdAt)}
                  </p>
                </div>
                <span
                  className={`${badgeClass} ${APPLICATION_STATUS_STYLES[application.status]}`}
                >
                  {APPLICATION_STATUS_LABELS[application.status]}
                </span>
              </div>

              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                <div className="rounded-lg bg-slate-50 px-3 py-2">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Statut du casting
                  </dt>
                  <dd className="mt-1 text-slate-900">
                    {CASTING_STATUS_LABELS[application.casting.status]}
                  </dd>
                </div>
                <div className="rounded-lg bg-slate-50 px-3 py-2">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Consentement au partage
                  </dt>
                  <dd className="mt-1 text-slate-900">
                    Donné le {formatDateTime(application.consentAt)}
                  </dd>
                </div>
              </dl>

              {application.coverMessage ? (
                <p className="mt-3 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700">
                  {application.coverMessage}
                </p>
              ) : null}

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Link
                  className={secondaryButtonClass}
                  href={`/dashboard/castings/${application.casting.id}`}
                >
                  Voir le casting
                </Link>
                {application.status !== 'RETIREE' && application.status !== 'DECLINEE' ? (
                  <button
                    type="button"
                    className={dangerButtonClass}
                    onClick={() => void withdraw(application)}
                    disabled={pendingId === application.id}
                  >
                    {pendingId === application.id ? 'Retrait…' : 'Retirer ma candidature'}
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
