import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { MyApplicationsList } from '@/features/castings/components/MyApplicationsList';
import { apiFetchOrNull } from '@/shared/lib/api';
import { getSessionUser } from '@/shared/lib/session';
import type { OwnedApplication, Paginated } from '@/shared/types/api';

export const metadata: Metadata = { title: 'Mes candidatures' };

export default async function MyApplicationsPage() {
  const user = await getSessionUser();
  if (!user || user.role !== 'MODELE') {
    redirect('/dashboard');
  }

  const applications = await apiFetchOrNull<Paginated<OwnedApplication>>(
    '/applications?take=100',
  ).catch(() => null);

  const items = applications?.items ?? [];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Mes candidatures</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
          Suivez chaque candidature : consultée, présélectionnée, retenue ou non retenue. Vous
          pouvez retirer une candidature tant qu’elle n’a pas reçu de décision définitive.
        </p>
      </header>

      <MyApplicationsList initial={items} />
    </div>
  );
}
