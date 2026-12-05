import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { CastingCard } from '@/features/castings/components/CastingCard';
import { ApiError, apiFetch } from '@/shared/lib/api';
import { CASTING_CATEGORY_LABELS } from '@/shared/lib/labels';
import { getSessionUser } from '@/shared/lib/session';
import {
  alertErrorClass,
  alertInfoClass,
  cardClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '@/shared/lib/ui';
import type { CastingCategory, Paginated, PublicCasting } from '@/shared/types/api';

export const metadata: Metadata = { title: 'Castings' };

const PAGE_SIZE = 12;
const CATEGORIES: CastingCategory[] = [
  'DEFILE',
  'SHOOTING_PHOTO',
  'PUBLICITE',
  'MODE_EDITORIAL',
  'BEAUTE',
  'ECOMMERCE',
  'VIDEO_CLIP',
  'EVENEMENTIEL',
  'AUTRE',
];

type CastingsPageProps = {
  searchParams: Promise<{
    city?: string;
    category?: string;
    openToBeginners?: string;
    q?: string;
    skip?: string;
  }>;
};

export default async function CastingsPage({ searchParams }: CastingsPageProps) {
  const user = await getSessionUser();
  if (!user || user.role !== 'MODELE') {
    redirect('/dashboard');
  }

  const params = await searchParams;
  const city = typeof params.city === 'string' ? params.city.trim() : '';
  const category = CATEGORIES.includes(params.category as CastingCategory)
    ? (params.category as CastingCategory)
    : undefined;
  const openToBeginners =
    params.openToBeginners === 'true' || params.openToBeginners === 'false'
      ? params.openToBeginners
      : '';
  const q = typeof params.q === 'string' ? params.q.trim() : '';
  const skip = Math.max(0, Number(params.skip ?? 0) || 0);

  const query = new URLSearchParams();
  if (city) query.set('city', city);
  if (category) query.set('category', category);
  if (openToBeginners) query.set('openToBeginners', openToBeginners);
  if (q) query.set('q', q);
  query.set('take', String(PAGE_SIZE));
  query.set('skip', String(skip));

  let results: Paginated<PublicCasting> | null = null;
  let error: string | null = null;
  try {
    results = await apiFetch<Paginated<PublicCasting>>(`/castings?${query.toString()}`);
  } catch (fetchError) {
    error =
      fetchError instanceof ApiError
        ? fetchError.message
        : 'Les castings sont momentanément indisponibles.';
  }

  const buildPageHref = (nextSkip: number): string => {
    const next = new URLSearchParams();
    if (city) next.set('city', city);
    if (category) next.set('category', category);
    if (openToBeginners) next.set('openToBeginners', openToBeginners);
    if (q) next.set('q', q);
    if (nextSkip > 0) next.set('skip', String(nextSkip));
    const suffix = next.toString();
    return suffix ? `/dashboard/castings?${suffix}` : '/dashboard/castings';
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Castings</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
          Annonces publiées après vérification par notre équipe. Chaque annonce indique sa
          rémunération et sa date limite de candidature. Aucun casting ne demande d’argent pour
          postuler.
        </p>
      </header>

      <section className={cardClass}>
        <form className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5" action="/dashboard/castings">
          <div className="lg:col-span-2">
            <label className={labelClass} htmlFor="q">
              Recherche
            </label>
            <input
              id="q"
              name="q"
              defaultValue={q}
              className={inputClass}
              placeholder="Titre du casting"
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="city">
              Ville
            </label>
            <input
              id="city"
              name="city"
              defaultValue={city}
              className={inputClass}
              placeholder="Cotonou"
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="category">
              Catégorie
            </label>
            <select id="category" name="category" defaultValue={category ?? ''} className={inputClass}>
              <option value="">Toutes</option>
              {CATEGORIES.map((value) => (
                <option key={value} value={value}>
                  {CASTING_CATEGORY_LABELS[value]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="openToBeginners">
              Débutants
            </label>
            <select
              id="openToBeginners"
              name="openToBeginners"
              defaultValue={openToBeginners}
              className={inputClass}
            >
              <option value="">Tous</option>
              <option value="true">Ouverts aux débutants</option>
              <option value="false">Non ouverts aux débutants</option>
            </select>
          </div>
          <div className="flex items-end gap-2 lg:col-span-5">
            <button type="submit" className={primaryButtonClass}>
              Rechercher
            </button>
            <Link className={secondaryButtonClass} href="/dashboard/castings">
              Réinitialiser
            </Link>
          </div>
        </form>
      </section>

      {error ? (
        <p className={alertErrorClass} role="alert">
          {error}
        </p>
      ) : null}

      {results ? (
        <p className={alertInfoClass}>
          {results.total === 0
            ? 'Aucun casting ne correspond à ces critères.'
            : `${results.total} casting${results.total > 1 ? 's' : ''} publié${results.total > 1 ? 's' : ''}.`}
        </p>
      ) : null}

      {results && results.items.length > 0 ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {results.items.map((casting) => (
            <CastingCard key={casting.id} casting={casting} />
          ))}
        </div>
      ) : null}

      {results && (skip > 0 || results.items.length === PAGE_SIZE) ? (
        <nav className="flex items-center justify-between gap-3" aria-label="Pagination">
          {skip > 0 ? (
            <Link className={secondaryButtonClass} href={buildPageHref(Math.max(0, skip - PAGE_SIZE))}>
              Précédent
            </Link>
          ) : (
            <span />
          )}
          {results.items.length === PAGE_SIZE ? (
            <Link className={secondaryButtonClass} href={buildPageHref(skip + PAGE_SIZE)}>
              Suivant
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}
