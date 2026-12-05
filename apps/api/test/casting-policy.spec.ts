import { describe, expect, it } from 'vitest';

import {
  detectForbiddenCriteria,
  detectMoneyRequest,
} from '../src/modules/castings/casting-policy';

describe('casting policy', () => {
  it('détecte une demande d’argent malgré les accents et la casse', () => {
    const result = detectMoneyRequest(
      'Des frais de dossier de 5 000 FCFA sont demandés. Paiement préalable obligatoire.',
    );

    expect(result.matched).toContain('frais de dossier');
    expect(result.matched).toContain('paiement prealable');
  });

  it('ne signale rien pour une annonce rémunérée normale', () => {
    const result = detectMoneyRequest(
      'Casting rémunéré pour un défilé. La prestation est payée à la fin de l’événement.',
    );

    expect(result.matched).toHaveLength(0);
  });

  it('détecte les critères discriminatoires interdits', () => {
    const result = detectForbiddenCriteria(
      'Nous recherchons des profils de religion musulmane, sans handicap.',
    );

    expect(result.matched).toContain('religion');
    expect(result.matched).toContain('handicap');
  });

  it('laisse passer des critères autorisés', () => {
    const result = detectForbiddenCriteria(
      'Profil confirmé, disponible à Cotonou, taille 170-174 cm, expérience en défilé.',
    );

    expect(result.matched).toHaveLength(0);
  });
});
