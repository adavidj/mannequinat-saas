import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { AdminCastingQueue } from '@/features/castings/components/AdminCastingQueue';
import { apiFetch } from '@/shared/lib/api';
import { CASTING_STATUS_LABELS } from '@/shared/lib/labels';
import { getSessionUser } from '@/shared/lib/session';
import { alertInfoClass, badgeClass } from '@/shared/lib/ui';
import type { CastingStatus, OwnedCasting, Paginated } from '@/shared/types/api';

export const metadata: Metadata = { title: 'Modération des castings' };

const STATUS_TABS: Array<{ value: CastingStatus; label: string }> = [
  { value: 'EN_VERIFICATION', label: 'En vérification' },
  { value: 'PUBLIE', label: 'Publiés' },
  { value: 'REFUSE', label: 'Refusés' },
  { value: 'BROUILLON', label: 'Brouillons' },
  { value: 'CLOS', label: 'Clos' },
];

type AdminCastingsPageProps = {
  searchParams: Promise<{ status?: string }>;
};

export default async function AdminCastingsPage({ searchParams }: AdminCastingsPageProps) {
  const user = await getSessionUser();
  if (!user || user.role !== 'ADMIN') {
    redirect('/dashboard');
  }

  const params = await searchParams;
  const status = STATUS_TABS.some((tab) => tab.value === params.status)
    ? (params.status as CastingStatus)
    : 'EN_VERIFICATION';

  const castings = await apiFetch<Paginated<OwnedCasting>>(
    `/admin/castings?status=${status}&take=100`,
  );

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Modération des castings</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
          Vérifiez que l’annonce ne demande aucune somme au modèle, que la rémunération est
          explicite et qu’aucun critère discriminatoire n’est présent. Les annonces signalées
          automatiquement apparaissent en priorité.
        </p>
        <p className="mt-2 text-sm font-medium text-slate-700">
          {castings.total} annonce{castings.total > 1 ? 's' : ''} ·{' '}
          {CASTING_STATUS_LABELS[status]}
        </p>
      </header>

      <nav className="flex flex-wrap gap-2" aria-label="Filtrer par statut">
        {STATUS_TABS.map((tab) => {
          const active = tab.value === status;
          return (
            <Link
              key={tab.value}
              href={`/dashboard/admin/castings?status=${tab.value}`}
              className={`${badgeClass} ${
                active
                  ? 'bg-ink-950 text-ivory-50 ring-ink-950'
                  : 'bg-white text-slate-600 ring-slate-200 hover:ring-gold-400'
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>

      {status !== 'EN_VERIFICATION' ? (
        <p className={alertInfoClass}>
          Seules les annonces en vérification peuvent être publiées ou refusées.
        </p>
      ) : null}

      <AdminCastingQueue initialCastings={castings.items} />
    </div>
  );
}
