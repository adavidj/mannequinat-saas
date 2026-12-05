import Link from 'next/link';

import {
  CASTING_CATEGORY_LABELS,
  REMUNERATION_TYPE_LABELS,
  formatDate,
} from '@/shared/lib/labels';
import { badgeClass } from '@/shared/lib/ui';
import type { PublicCasting } from '@/shared/types/api';

export function CastingCard({ casting }: { casting: PublicCasting }) {
  return (
    <article className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">
            {CASTING_CATEGORY_LABELS[casting.category]} · {casting.city}
          </p>
          <h2 className="mt-1 text-lg font-semibold text-slate-900">{casting.title}</h2>
          <p className="text-sm text-slate-600">{casting.organization.name}</p>
        </div>
        {casting.openToBeginners ? (
          <span className={`${badgeClass} bg-emerald-50 text-emerald-800 ring-emerald-200`}>
            Ouvert aux débutants
          </span>
        ) : null}
      </div>

      <p className="mt-3 line-clamp-3 text-sm leading-6 text-slate-600">{casting.description}</p>

      <dl className="mt-4 grid gap-2 text-xs text-slate-600 sm:grid-cols-2">
        <div>
          <dt className="font-semibold uppercase tracking-wide text-slate-500">Prestation</dt>
          <dd className="mt-0.5 text-slate-900">{formatDate(casting.eventDate)}</dd>
        </div>
        <div>
          <dt className="font-semibold uppercase tracking-wide text-slate-500">Postuler avant</dt>
          <dd className="mt-0.5 text-slate-900">{formatDate(casting.applicationDeadline)}</dd>
        </div>
        <div>
          <dt className="font-semibold uppercase tracking-wide text-slate-500">Rémunération</dt>
          <dd className="mt-0.5 text-slate-900">
            {REMUNERATION_TYPE_LABELS[casting.remunerationType]}
          </dd>
        </div>
        <div>
          <dt className="font-semibold uppercase tracking-wide text-slate-500">Candidatures</dt>
          <dd className="mt-0.5 text-slate-900">{casting.applicationCount}</dd>
        </div>
      </dl>

      <div className="mt-4">
        <Link
          className="inline-flex items-center justify-center rounded-full bg-ink-950 px-5 py-2.5 text-[11px] font-bold uppercase tracking-widest text-ivory-50 transition-colors hover:bg-brand-900"
          href={`/dashboard/castings/${casting.id}`}
        >
          Voir le casting
        </Link>
      </div>
    </article>
  );
}
