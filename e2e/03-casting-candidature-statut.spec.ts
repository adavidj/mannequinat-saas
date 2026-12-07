import { expect, test } from './fixtures';
import {
  adminSession,
  createCasting,
  createOrganization,
  createProfile,
  createVerifiedAccount,
  publishCasting,
  submitCasting,
  verifyOrganization,
} from './helpers/api';
import { WEB_URL, uniqueEmail } from './helpers/env';
import { loginWithUi } from './helpers/ui';

test.describe('Parcours 3 — casting, candidature et décision du recruteur', () => {
  test('un modèle postule, le recruteur présélectionne et le statut est visible', async ({
    page,
    request,
    browser,
  }) => {
    const suffix = Date.now().toString(36);
    const admin = await adminSession(request);
    const agency = await createVerifiedAccount(request, {
      role: 'AGENCE',
      email: uniqueEmail('agence-parcours3'),
    });
    const organization = await createOrganization(request, agency, `Agence E2E ${suffix}`);
    await verifyOrganization(request, admin, organization.id);

    const start = Date.now();
    const title = `Casting E2E ${suffix}`;
    const casting = await createCasting(request, agency, {
      title,
      description:
        'Casting de test de bout en bout : recherche de modèles disponibles pour une séance photo éditoriale à Cotonou. Aucune participation financière demandée.',
      category: 'SHOOTING_PHOTO',
      city: 'Cotonou',
      eventDate: new Date(start + 20 * 86_400_000).toISOString(),
      applicationDeadline: new Date(start + 10 * 86_400_000).toISOString(),
      remunerationType: 'REMUNEREE',
      remunerationDetail: '50 000 FCFA pour la séance',
      openToBeginners: true,
    });
    await submitCasting(request, agency, casting.id);
    await publishCasting(request, admin, casting.id);

    const displayName = `Modèle Casting ${suffix}`;
    const model = await createVerifiedAccount(request, {
      role: 'MODELE',
      email: uniqueEmail('modele-parcours3'),
    });
    await createProfile(request, model, { displayName, visibility: 'PRIVATE' });

    // Le modèle postule depuis la fiche réelle du casting.
    await loginWithUi(page, model.email, model.password);
    await page.goto(`/dashboard/castings/${casting.id}`);
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await page
      .locator('#coverMessage')
      .fill('Je suis disponible pour cette séance et je souhaite vous présenter mon travail.');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Envoyer ma candidature' }).click();
    await expect(page.getByRole('heading', { name: 'Candidature envoyée' })).toBeVisible();
    await expect(page.getByText('Vous avez déjà postulé à ce casting.')).toBeVisible();

    // Le recruteur traite la candidature dans sa propre session.
    const agencyContext = await browser.newContext({ baseURL: WEB_URL });
    const agencyPage = await agencyContext.newPage();
    try {
      await loginWithUi(agencyPage, agency.email, agency.password);
      await agencyPage.goto(`/dashboard/mes-castings/${casting.id}`);

      const applicationCard = agencyPage.locator('li').filter({ hasText: displayName }).first();
      await expect(applicationCard).toBeVisible();
      await applicationCard.getByRole('button', { name: 'Présélectionner' }).click();
      await expect(
        agencyPage.getByText(new RegExp(`${displayName}.*Présélectionnée`)).first(),
      ).toBeVisible();
    } finally {
      await agencyContext.close();
    }

    // Le modèle retrouve la décision dans ses candidatures.
    await page.goto('/dashboard/candidatures');
    const modelApplication = page.locator('li').filter({ hasText: title }).first();
    await expect(modelApplication).toBeVisible();
    await expect(modelApplication.getByText('Présélectionnée')).toBeVisible();
  });
});
