'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';

import { browserApi, browserApiMessage } from '@/shared/lib/browser-api';
import { APPLICATION_STATUS_LABELS } from '@/shared/lib/labels';
import {
  alertErrorClass,
  alertSuccessClass,
  badgeClass,
  cardClass,
  errorTextClass,
  hintTextClass,
  inputClass,
  labelClass,
  primaryButtonClass,
} from '@/shared/lib/ui';
import type { ApplicationStatus } from '@/shared/types/api';

export const APPLICATION_CONSENT_TEXT =
  "J'autorise cette organisation à consulter mon profil pour ce casting, y compris les tranches d'âge et de taille calculées. Mes mensurations exactes restent chiffrées.";

export function ApplyToCastingForm({
  castingId,
  canApply,
  blockedReason,
  hasApplied,
  applicationStatus,
}: {
  castingId: string;
  canApply: boolean;
  blockedReason: string | null;
  hasApplied: boolean;
  applicationStatus: ApplicationStatus | null;
}) {
  const router = useRouter();
  const [consent, setConsent] = useState(false);
  const [coverMessage, setCoverMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (hasApplied) {
    return (
      <section className={cardClass}>
        <h2 className="text-lg font-semibold text-slate-900">Candidature envoyée</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Vous avez déjà postulé à ce casting. Suivez l’avancement de votre candidature depuis
          votre espace.
        </p>
        {applicationStatus ? (
          <p className="mt-3">
            <span className={`${badgeClass} bg-sky-50 text-sky-800 ring-sky-200`}>
              {APPLICATION_STATUS_LABELS[applicationStatus]}
            </span>
          </p>
        ) : null}
      </section>
    );
  }

  if (!canApply) {
    return (
      <section className={cardClass}>
        <h2 className="text-lg font-semibold text-slate-900">Candidatures fermées</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          {blockedReason ?? 'Les candidatures ne sont pas ouvertes pour ce casting.'}
        </p>
      </section>
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!consent) {
      setError('Vous devez accepter le partage de votre profil pour postuler.');
      return;
    }
    const trimmed = coverMessage.trim();
    if (trimmed.length > 0 && trimmed.length < 20) {
      setError('Votre message doit contenir au moins 20 caractères ou rester vide.');
      return;
    }

    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await browserApi(`/applications/${castingId}`, {
        method: 'POST',
        body: JSON.stringify({
          consent: true,
          ...(trimmed ? { coverMessage: trimmed } : {}),
        }),
      });
      setNotice('Votre candidature a bien été envoyée. Le recruteur est notifié.');
      setConsent(false);
      setCoverMessage('');
      router.refresh();
    } catch (submitError) {
      setError(browserApiMessage(submitError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className={cardClass}>
      <h2 className="text-lg font-semibold text-slate-900">Postuler à ce casting</h2>
      <p className={hintTextClass}>
        Votre candidature partage votre profil (nom d’artiste, ville, photos approuvées) avec cette
        organisation pour ce casting uniquement. Aucune coordonnée personnelle n’est transmise.
      </p>

      {error ? (
        <p className={`${alertErrorClass} mt-4`} role="alert">
          {error}
        </p>
      ) : null}
      {notice ? <p className={`${alertSuccessClass} mt-4`}>{notice}</p> : null}

      <form className="mt-4 space-y-4" onSubmit={submit}>
        <div>
          <label className={labelClass} htmlFor="coverMessage">
            Message au recruteur (facultatif)
          </label>
          <textarea
            id="coverMessage"
            className={inputClass}
            rows={4}
            maxLength={1_000}
            value={coverMessage}
            onChange={(event) => setCoverMessage(event.target.value)}
            placeholder="Présentez votre motivation en quelques lignes."
          />
        </div>

        <label className="flex items-start gap-3 rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-700">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-700 focus:ring-brand-500"
            checked={consent}
            onChange={(event) => setConsent(event.target.checked)}
          />
          <span>
            {APPLICATION_CONSENT_TEXT} Le consentement est enregistré avec la date et l’heure de
            l’envoi.
          </span>
        </label>
        {!consent && error ? <p className={errorTextClass}>{error}</p> : null}

        <button type="submit" className={primaryButtonClass} disabled={submitting}>
          {submitting ? 'Envoi…' : 'Envoyer ma candidature'}
        </button>
      </form>
    </section>
  );
}
