'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { browserApi, browserApiMessage } from '@/shared/lib/browser-api';
import { secondaryButtonClass } from '@/shared/lib/ui';

type FavoriteButtonProps = {
  profileId: string;
  organizationId: string;
  initialFavorite: boolean;
};

export function FavoriteButton({
  profileId,
  organizationId,
  initialFavorite,
}: FavoriteButtonProps) {
  const router = useRouter();
  const [favorite, setFavorite] = useState(initialFavorite);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = async () => {
    setPending(true);
    setError(null);
    try {
      const result = await browserApi<{ favorite: boolean }>(
        `/discovery/favorites/${profileId}?organizationId=${encodeURIComponent(organizationId)}`,
        { method: favorite ? 'DELETE' : 'PUT' },
      );
      setFavorite(result.favorite);
      router.refresh();
    } catch (toggleError) {
      setError(browserApiMessage(toggleError));
    } finally {
      setPending(false);
    }
  };

  return (
    <div>
      <button
        type="button"
        className={secondaryButtonClass}
        onClick={toggle}
        disabled={pending}
        aria-pressed={favorite}
      >
        {favorite ? '★ Retirer des favoris' : '☆ Ajouter aux favoris'}
      </button>
      {error ? (
        <p className="mt-1 text-xs text-red-600" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
