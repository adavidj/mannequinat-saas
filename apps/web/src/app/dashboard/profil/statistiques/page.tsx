import type { Metadata } from 'next';
import Link from 'next/link';

import { ApiError, apiFetch } from '@/shared/lib/api';
import { secondaryButtonClass } from '@/shared/lib/ui';
import type { ProfileStats } from '@/shared/types/api';

export const metadata: Metadata = { title: 'Statistiques de mon profil' };

export default async function ProfileStatsPage() {
  let stats: ProfileStats | null = null;
  let locked = false;

  try {
    stats = await apiFetch<ProfileStats>('/profiles/me/stats');
  } catch (error) {
    if (error instanceof ApiError && error.status === 403) {
      locked = true;
    } else {
      throw error;
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Statistiques de mon profil
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">
          Combien de fois votre profil a été affiché aux organisations vérifiées, et combien
          d’organisations différentes l’ont consulté.
        </p>
      </header>

      {locked || !stats ? (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
          <p className="text-sm font-semibold text-amber-900">Inclus dans la formule Premium</p>
          <p className="mt-2 max-w-xl text-sm leading-6 text-amber-900/80">
            Les statistiques de vues sont réservées à la formule Modèle Premium. Elles vous
            indiquent l’intérêt réel des agences pour votre profil, sans jamais révéler leur
            identité.
          </p>
          <Link href="/dashboard/abonnement" className={`${secondaryButtonClass} mt-4`}>
            Voir les formules
          </Link>
        </section>
      ) : (
        <section className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Vues des 30 derniers jours" value={stats.viewsLast30Days} />
          <StatCard label="Vues depuis la création du profil" value={stats.totalViews} />
          <StatCard label="Organisations distinctes" value={stats.organizations} />
        </section>
      )}

      <p className="text-xs leading-6 text-slate-500">
        Une vue est comptée une fois par organisation et par jour, lorsqu’un profil approuvé
        apparaît dans les résultats de découverte. Les valeurs exactes de vos mensurations restent
        chiffrées et ne sont jamais exposées dans ces statistiques.
      </p>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">{label}</p>
      <p className="mt-3 font-display text-4xl font-light text-slate-900">
        {new Intl.NumberFormat('fr-FR').format(value)}
      </p>
    </article>
  );
}
