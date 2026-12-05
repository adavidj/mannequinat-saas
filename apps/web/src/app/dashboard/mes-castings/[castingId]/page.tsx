import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { RecruiterCastingDetail } from '@/features/castings/components/RecruiterCastingDetail';
import { ApiError, apiFetch } from '@/shared/lib/api';
import { getSessionUser } from '@/shared/lib/session';
import { alertErrorClass, secondaryButtonClass } from '@/shared/lib/ui';
import type { OwnedCasting, Paginated, RecruiterApplication } from '@/shared/types/api';

export const metadata: Metadata = { title: 'Détail du casting' };

type RecruiterCastingPageProps = {
  params: Promise<{ castingId: string }>;
};

export default async function RecruiterCastingPage({ params }: RecruiterCastingPageProps) {
  const user = await getSessionUser();
  if (!user || user.role !== 'AGENCE') {
    redirect('/dashboard');
  }

  const { castingId } = await params;

  let casting: OwnedCasting | null = null;
  let applications: RecruiterApplication[] = [];
  let error: string | null = null;

  try {
    const [castingResult, applicationsResult] = await Promise.all([
      apiFetch<OwnedCasting>(`/organizations/me/castings/${castingId}`),
      apiFetch<Paginated<RecruiterApplication>>(
        `/organizations/me/castings/${castingId}/applications?take=100`,
      ),
    ]);
    casting = castingResult;
    applications = applicationsResult.items;
  } catch (fetchError) {
    error =
      fetchError instanceof ApiError
        ? fetchError.message
        : 'Ce casting est momentanément indisponible.';
  }

  if (error || !casting) {
    return (
      <div className="space-y-4">
        <p className={alertErrorClass} role="alert">
          {error ?? 'Casting introuvable.'}
        </p>
        <Link className={secondaryButtonClass} href="/dashboard/mes-castings">
          Retour à mes castings
        </Link>
      </div>
    );
  }

  return <RecruiterCastingDetail casting={casting} applications={applications} />;
}
