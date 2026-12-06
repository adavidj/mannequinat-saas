'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { browserApi, browserApiMessage } from '@/shared/lib/browser-api';
import { secondaryButtonClass } from '@/shared/lib/ui';

type RemoveShortlistItemButtonProps = {
  shortlistId: string;
  profileId: string;
  displayName: string;
};

export function RemoveShortlistItemButton({
  shortlistId,
  profileId,
  displayName,
}: RemoveShortlistItemButtonProps) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remove = async () => {
    setPending(true);
    setError(null);
    try {
      await browserApi(`/discovery/shortlists/${shortlistId}/items/${profileId}`, {
        method: 'DELETE',
      });
      router.refresh();
    } catch (removeError) {
      setError(browserApiMessage(removeError));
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
        aria-label={`Retirer ${displayName} de la shortlist`}
      >
        {pending ? 'Retrait…' : 'Retirer'}
      </button>
      {error ? (
        <p className="mt-1 text-xs text-red-600" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
