'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import {
  castingCategoryOptions,
  castingFormSchema,
  castingToPayload,
  emptyCastingFormValues,
  remunerationTypeOptions,
  type CastingFormValues,
} from '@/features/castings/schemas';
import { browserApi, browserApiMessage } from '@/shared/lib/browser-api';
import {
  CASTING_CATEGORY_LABELS,
  REMUNERATION_TYPE_LABELS,
} from '@/shared/lib/labels';
import {
  alertErrorClass,
  cardClass,
  errorTextClass,
  hintTextClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '@/shared/lib/ui';
import type { OwnedCasting } from '@/shared/types/api';

export function CastingCreateForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CastingFormValues>({
    resolver: zodResolver(castingFormSchema),
    defaultValues: emptyCastingFormValues(),
  });

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    try {
      const created = await browserApi<OwnedCasting>('/organizations/me/castings', {
        method: 'POST',
        body: JSON.stringify(castingToPayload(values)),
      });
      router.push(`/dashboard/mes-castings/${created.id}`);
      router.refresh();
    } catch (submitError) {
      setError(browserApiMessage(submitError));
    }
  });

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Nouveau casting</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
          L’annonce est d’abord enregistrée en brouillon. Vous la relirez puis la soumettrez à
          notre équipe, qui la publie après vérification.
        </p>
      </header>

      {error ? (
        <p className={alertErrorClass} role="alert">
          {error}
        </p>
      ) : null}

      <form className="space-y-6" onSubmit={onSubmit} noValidate>
        <section className={cardClass}>
          <h2 className="text-lg font-semibold text-slate-900">Annonce</h2>
          <div className="mt-4 space-y-4">
            <div>
              <label className={labelClass} htmlFor="title">
                Titre
              </label>
              <input
                id="title"
                className={inputClass}
                placeholder="Défilé de mode à Cotonou"
                aria-invalid={Boolean(errors.title)}
                {...register('title')}
              />
              {errors.title ? <p className={errorTextClass}>{errors.title.message}</p> : null}
            </div>

            <div>
              <label className={labelClass} htmlFor="description">
                Description
              </label>
              <textarea
                id="description"
                className={inputClass}
                rows={6}
                placeholder="Décrivez la prestation, le contexte, les conditions et les attentes."
                aria-invalid={Boolean(errors.description)}
                {...register('description')}
              />
              {errors.description ? (
                <p className={errorTextClass}>{errors.description.message}</p>
              ) : (
                <p className={hintTextClass}>50 caractères minimum.</p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={labelClass} htmlFor="category">
                  Catégorie
                </label>
                <select id="category" className={inputClass} {...register('category')}>
                  {castingCategoryOptions.map((category) => (
                    <option key={category} value={category}>
                      {CASTING_CATEGORY_LABELS[category]}
                    </option>
                  ))}
                </select>
                {errors.category ? (
                  <p className={errorTextClass}>{errors.category.message}</p>
                ) : null}
              </div>

              <div>
                <label className={labelClass} htmlFor="city">
                  Ville
                </label>
                <input
                  id="city"
                  className={inputClass}
                  placeholder="Cotonou"
                  aria-invalid={Boolean(errors.city)}
                  {...register('city')}
                />
                {errors.city ? <p className={errorTextClass}>{errors.city.message}</p> : null}
              </div>

              <div>
                <label className={labelClass} htmlFor="eventDate">
                  Date de prestation
                </label>
                <input
                  id="eventDate"
                  type="date"
                  className={inputClass}
                  aria-invalid={Boolean(errors.eventDate)}
                  {...register('eventDate')}
                />
                {errors.eventDate ? (
                  <p className={errorTextClass}>{errors.eventDate.message}</p>
                ) : null}
              </div>

              <div>
                <label className={labelClass} htmlFor="applicationDeadline">
                  Date limite de candidature
                </label>
                <input
                  id="applicationDeadline"
                  type="date"
                  className={inputClass}
                  aria-invalid={Boolean(errors.applicationDeadline)}
                  {...register('applicationDeadline')}
                />
                {errors.applicationDeadline ? (
                  <p className={errorTextClass}>{errors.applicationDeadline.message}</p>
                ) : null}
              </div>

              <div>
                <label className={labelClass} htmlFor="remunerationType">
                  Type de rémunération
                </label>
                <select
                  id="remunerationType"
                  className={inputClass}
                  {...register('remunerationType')}
                >
                  {remunerationTypeOptions.map((type) => (
                    <option key={type} value={type}>
                      {REMUNERATION_TYPE_LABELS[type]}
                    </option>
                  ))}
                </select>
                {errors.remunerationType ? (
                  <p className={errorTextClass}>{errors.remunerationType.message}</p>
                ) : null}
              </div>

              <div>
                <label className={labelClass} htmlFor="remunerationDetail">
                  Détail de la rémunération
                </label>
                <input
                  id="remunerationDetail"
                  className={inputClass}
                  placeholder="Cachet de 25 000 FCFA, tenues fournies…"
                  aria-invalid={Boolean(errors.remunerationDetail)}
                  {...register('remunerationDetail')}
                />
                {errors.remunerationDetail ? (
                  <p className={errorTextClass}>{errors.remunerationDetail.message}</p>
                ) : (
                  <p className={hintTextClass}>
                    Obligatoire : indiquez le montant ou précisez l’absence de rémunération.
                  </p>
                )}
              </div>
            </div>

            <label className="flex items-start gap-3 rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-700">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-700 focus:ring-brand-500"
                {...register('openToBeginners')}
              />
              <span>
                <span className="font-semibold">Ouvert aux débutants.</span> Si cette case n’est pas
                cochée, les profils débutants ne pourront pas postuler.
              </span>
            </label>
          </div>
        </section>

        <section className={cardClass}>
          <h2 className="text-lg font-semibold text-slate-900">Critères (facultatifs)</h2>
          <p className={hintTextClass}>
            Seuls ces critères structurés sont autorisés. Les demandes fondées sur l’origine, la
            religion, l’orientation sexuelle, la santé ou l’apparence sont interdites et entraînent
            le refus de l’annonce.
          </p>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="criteriaCity">
                Ville recherchée
              </label>
              <input
                id="criteriaCity"
                className={inputClass}
                placeholder="Cotonou"
                {...register('criteriaCity')}
              />
              {errors.criteriaCity ? (
                <p className={errorTextClass}>{errors.criteriaCity.message}</p>
              ) : null}
            </div>

            <div>
              <label className={labelClass} htmlFor="criteriaSpecialty">
                Spécialité
              </label>
              <select
                id="criteriaSpecialty"
                className={inputClass}
                {...register('criteriaSpecialty')}
              >
                <option value="">Indifférent</option>
                <option value="MODE_EDITORIAL">Mode éditoriale</option>
                <option value="COMMERCIAL_PUBLICITE">Publicité</option>
                <option value="BEAUTE">Beauté</option>
                <option value="DEFILE">Défilé</option>
                <option value="PHOTO">Photo</option>
                <option value="ECOMMERCE">E-commerce</option>
                <option value="VIDEO">Vidéo</option>
              </select>
            </div>

            <div>
              <label className={labelClass} htmlFor="criteriaAgeBand">
                Tranche d’âge
              </label>
              <select id="criteriaAgeBand" className={inputClass} {...register('criteriaAgeBand')}>
                <option value="">Indifférent</option>
                <option value="18-20">18–20 ans</option>
                <option value="21-25">21–25 ans</option>
                <option value="26-30">26–30 ans</option>
                <option value="31-35">31–35 ans</option>
                <option value="36+">36 ans et plus</option>
              </select>
            </div>

            <div>
              <label className={labelClass} htmlFor="criteriaHeightBand">
                Tranche de taille
              </label>
              <select
                id="criteriaHeightBand"
                className={inputClass}
                {...register('criteriaHeightBand')}
              >
                <option value="">Indifférent</option>
                <option value="<160">Moins de 160 cm</option>
                <option value="160-169">160–169 cm</option>
                <option value="170-174">170–174 cm</option>
                <option value="175-179">175–179 cm</option>
                <option value="180+">180 cm et plus</option>
              </select>
            </div>

            <div>
              <label className={labelClass} htmlFor="criteriaExperience">
                Niveau d’expérience
              </label>
              <select
                id="criteriaExperience"
                className={inputClass}
                {...register('criteriaExperience')}
              >
                <option value="">Indifférent</option>
                <option value="DEBUTANT">Débutant</option>
                <option value="CONFIRME">Confirmé</option>
              </select>
            </div>

            <div>
              <label className={labelClass} htmlFor="criteriaAvailability">
                Disponibilité requise
              </label>
              <input
                id="criteriaAvailability"
                className={inputClass}
                placeholder="Disponible le 12 décembre, en journée"
                {...register('criteriaAvailability')}
              />
              {errors.criteriaAvailability ? (
                <p className={errorTextClass}>{errors.criteriaAvailability.message}</p>
              ) : null}
            </div>
          </div>
        </section>

        <div className="flex flex-wrap gap-3">
          <button type="submit" className={primaryButtonClass} disabled={isSubmitting}>
            {isSubmitting ? 'Enregistrement…' : 'Enregistrer le brouillon'}
          </button>
          <button
            type="button"
            className={secondaryButtonClass}
            onClick={() => router.push('/dashboard/mes-castings')}
          >
            Annuler
          </button>
        </div>
      </form>
    </div>
  );
}
