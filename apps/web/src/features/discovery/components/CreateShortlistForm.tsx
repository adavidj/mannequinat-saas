'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { browserApi, browserApiMessage } from '@/shared/lib/browser-api';
import { inputClass, primaryButtonClass } from '@/shared/lib/ui';

type CreateShortlistFormProps = {
  organizationId: string;
};

export function CreateShortlistForm({ organizationId }: CreateShortlistFormProps) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setPending(true);
    setError(null);
    try {
      await browserApi('/discovery/shortlists', {
        method: 'POST',
        body: JSON.stringify({ name: name.trim(), organizationId }),
      });
      setName('');
      router.refresh();
    } catch (submitError) {
      setError(browserApiMessage(submitError));
    } finally {
      setPending(false);
    }
  };

  return (
    <form
      className="flex flex-col gap-2 sm:flex-row"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <input
        className={`${inputClass} flex-1`}
        value={name}
        onChange={(event) => setName(event.target.value)}
        placeholder="Nom de la shortlist"
        maxLength={60}
        required
      />
      <button type="submit" className={primaryButtonClass} disabled={pending || name.trim().length < 2}>
        {pending ? 'Création…' : 'Créer une shortlist'}
      </button>
      {error ? (
        <p className="text-xs text-red-600" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
