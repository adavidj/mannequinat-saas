'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { browserApi, browserApiMessage } from '@/shared/lib/browser-api';
import { inputClass, secondaryButtonClass } from '@/shared/lib/ui';
import type { ShortlistSummary } from '@/shared/types/api';

type ShortlistAdderProps = {
  profileId: string;
  shortlists: ShortlistSummary[];
};

export function ShortlistAdder({ profileId, shortlists }: ShortlistAdderProps) {
  const router = useRouter();
  const [selected, setSelected] = useState(shortlists[0]?.id ?? '');
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (shortlists.length === 0) {
    return (
      <p className="text-xs text-slate-500">
        Créez une shortlist depuis « Profils enregistrés » pour classer ce profil.
      </p>
    );
  }

  const add = async () => {
    if (!selected) {
      return;
    }
    setPending(true);
    setError(null);
    setFeedback(null);
    try {
      await browserApi(`/discovery/shortlists/${selected}/items`, {
        method: 'POST',
        body: JSON.stringify({ profileId }),
      });
      setFeedback('Ajouté à la shortlist.');
      router.refresh();
    } catch (addError) {
      setError(browserApiMessage(addError));
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="space-y-1">
      <div className="flex gap-2">
        <select
          aria-label="Choisir une shortlist"
          className={`${inputClass} flex-1`}
          value={selected}
          onChange={(event) => setSelected(event.target.value)}
        >
          {shortlists.map((shortlist) => (
            <option key={shortlist.id} value={shortlist.id}>
              {shortlist.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={secondaryButtonClass}
          onClick={add}
          disabled={pending || !selected}
        >
          {pending ? 'Ajout…' : 'Ajouter'}
        </button>
      </div>
      {feedback ? <p className="text-xs text-emerald-700">{feedback}</p> : null}
      {error ? (
        <p className="text-xs text-red-600" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
