import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { CastingCreateForm } from '@/features/castings/components/CastingCreateForm';
import { apiFetchOrNull } from '@/shared/lib/api';
import { getSessionUser } from '@/shared/lib/session';
import { cardClass, primaryButtonClass } from '@/shared/lib/ui';
import type { OwnedOrganization } from '@/shared/types/api';

export const metadata: Metadata = { title: 'Nouveau casting' };

export default async function NewCastingPage() {
  const user = await getSessionUser();
  if (!user || user.role !== 'AGENCE') {
    redirect('/dashboard');
  }

  const organizations = (await apiFetchOrNull<OwnedOrganization[]>('/organizations/me')) ?? [];
  const verifiedOrganization = organizations.find(
    (organization) =>
      organization.verificationStatus === 'VERIFIED' &&
      (organization.type === 'AGENCY' || organization.type === 'RECRUITER'),
  );

  if (!verifiedOrganization) {
    return (
      <div className="space-y-6">
        <header>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Nouveau casting</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Seules les organisations vérifiées peuvent publier une annonce.
          </p>
        </header>
        <section className={cardClass}>
          <h2 className="text-lg font-semibold text-slate-900">Vérification requise</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Déclarez votre organisation avec un numéro IFU ou RCCM, puis attendez la validation de
            notre équipe.
          </p>
          <Link className={`${primaryButtonClass} mt-5`} href="/dashboard/organisation">
            Voir mon organisation
          </Link>
        </section>
      </div>
    );
  }

  return <CastingCreateForm />;
}
