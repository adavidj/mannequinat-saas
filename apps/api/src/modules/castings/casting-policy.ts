/**
 * Contrôles automatiques d'une annonce de casting.
 *
 * - `detectMoneyRequest` : une annonce qui demande de l'argent au modèle
 *   (frais de dossier, caution, hébergement payant) part en relecture renforcée.
 * - `detectForbiddenCriteria` : les critères discriminatoires sont interdits et
 *   l'annonce est refusée avant même la relecture.
 */
export type DetectionResult = {
  matched: string[];
};

const MONEY_REQUEST_TERMS = [
  'frais de dossier',
  'frais de participation',
  'caution',
  'paiement prealable',
  'payer avant',
  'acompte',
  'avance',
  'hebergement payant',
  'frais d hebergement',
  'mobile money',
  'momo',
  'wave',
  'especes',
  'cash',
  'virement',
];

const FORBIDDEN_CRITERIA_TERMS = [
  'origine ethnique',
  'ethnie',
  'race',
  'couleur de peau',
  'religion',
  'musulman',
  'chretien',
  'orientation sexuelle',
  'homosexual',
  'heterosexual',
  'etat de sante',
  'handicap',
  'maladie',
  'grossesse',
  'enceinte',
];

function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, ' ')
    .replace(/\s+/g, ' ');
}

export function detectMoneyRequest(text: string): DetectionResult {
  const normalized = normalize(text);
  const matched = MONEY_REQUEST_TERMS.filter((term) => normalized.includes(term));
  return { matched };
}

export function detectForbiddenCriteria(text: string): DetectionResult {
  const normalized = normalize(text);
  const matched = FORBIDDEN_CRITERIA_TERMS.filter((term) => normalized.includes(term));
  return { matched };
}
