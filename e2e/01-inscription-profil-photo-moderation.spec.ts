import { expect, test } from './fixtures';
import { createTestImage } from './helpers/images';
import { TEST_PASSWORD, WEB_URL, uniqueEmail } from './helpers/env';
import { loginAdminWithUi, registerModelWithUi } from './helpers/ui';

test.describe('Parcours 1 — inscription, profil, photo et modération', () => {
  test('un modèle crée son profil, envoie une photo et la voit approuvée', async ({
    page,
    browser,
  }) => {
    const email = uniqueEmail('modele-parcours1');
    const displayName = `Awa E2E ${Date.now().toString(36)}`;

    await registerModelWithUi(page, { email, password: TEST_PASSWORD });

    await expect(page.getByRole('heading', { name: 'Votre espace ModelBénin' })).toBeVisible();

    await page.goto('/dashboard/profil');
    await page.locator('#displayName').fill(displayName);
    await page.locator('#birthDate').fill('1995-05-05');
    await page.locator('#city').fill('Cotonou');
    await page.locator('#heightCm').fill('172');
    await page.locator('#chestCm').fill('84');
    await page.locator('#waistCm').fill('64');
    await page.locator('#hipsCm').fill('90');
    await page.locator('#availability').selectOption('IMMEDIATE');
    await page.getByRole('button', { name: 'Créer mon profil' }).click();
    await expect(page.getByText('Profil enregistré.')).toBeVisible();

    await page.goto('/dashboard/photos');
    const portraitCard = page
      .locator('article')
      .filter({ has: page.getByRole('heading', { name: 'Portrait', exact: true }) });
    await portraitCard.locator('input[type="file"]').setInputFiles({
      name: 'portrait.png',
      mimeType: 'image/png',
      buffer: await createTestImage(),
    });
    await expect(
      page.getByText('Photo envoyée. Elle sera visible après modération.'),
    ).toBeVisible();
    await expect(portraitCard.getByText('En attente de modération')).toBeVisible();

    // La modération se fait dans une session administrateur distincte, comme
    // en exploitation : l'admin ouvre sa file, voit la photo et l'approuve.
    const adminContext = await browser.newContext({ baseURL: WEB_URL });
    const adminPage = await adminContext.newPage();
    try {
      await loginAdminWithUi(adminPage);
      await adminPage.goto('/dashboard/admin/photos');

      const pendingCard = adminPage.locator('article').filter({ hasText: displayName });
      await expect(pendingCard).toBeVisible();
      await pendingCard.getByRole('button', { name: 'Approuver' }).click();
      await expect(adminPage.getByText(`Photo de ${displayName} approuvée.`)).toBeVisible();
    } finally {
      await adminContext.close();
    }

    await page.goto('/dashboard/photos');
    const approvedCard = page
      .locator('article')
      .filter({ has: page.getByRole('heading', { name: 'Portrait', exact: true }) });
    await expect(approvedCard.getByText('Approuvée')).toBeVisible();
    await expect(page.getByText('Photos guidées approuvées :')).toBeVisible();
  });
});
