'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { browserApi, browserApiMessage } from '@/shared/lib/browser-api';
import { secondaryButtonClass } from '@/shared/lib/ui';

type DeleteShortlistButtonProps = {
  shortlistId: string;
  name: string;
};

export function DeleteShortlistButton({ shortlistId, name }: DeleteShortlistButtonProps) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remove = async () => {
    if (!window.confirm(`Supprimer la shortlist « ${name} » ?`)) {
      return;
    }
    setPending(true);
    setError(null);
    try {
      await browserApi(`/discovery/shortlists/${shortlistId}`, { method: 'DELETE' });
      router.refresh();
    } catch (deleteError) {
      setError(browserApiMessage(deleteError));
    } finally {
      setPending(false);
    }
  };

  return (
    <div>
      <button
        type="button"
        className={secondaryButtonClass}
        onClick={remove}
        disabled={pending}
      >
        {pending ? 'Suppression…' : 'Supprimer'}
      </button>
      {error ? (
        <p className="mt-1 text-xs text-red-600" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
