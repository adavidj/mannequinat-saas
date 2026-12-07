import { expect, test } from './fixtures';
import { createVerifiedAccount } from './helpers/api';
import { TEST_PASSWORD } from './helpers/env';
import { loginWithUi } from './helpers/ui';

test.describe('Parcours 2 — connexion, rafraîchissement et déconnexion', () => {
  test('le tableau de bord reste accessible après rotation du jeton, puis la déconnexion le ferme', async ({
    page,
    request,
    context,
  }) => {
    const account = await createVerifiedAccount(request, { role: 'MODELE' });

    await loginWithUi(page, account.email, TEST_PASSWORD);
    await expect(page.getByRole('heading', { name: 'Votre espace ModelBénin' })).toBeVisible();

    // Simule l'expiration du jeton d'accès : seul le refresh cookie subsiste.
    await context.clearCookies({ name: 'mb_access' });
    const afterClear = await context.cookies();
    expect(afterClear.some((cookie) => cookie.name === 'mb_refresh')).toBe(true);
    expect(afterClear.some((cookie) => cookie.name === 'mb_access')).toBe(false);

    await page.reload();
    await expect(page.getByRole('heading', { name: 'Votre espace ModelBénin' })).toBeVisible();
    const refreshedCookies = await context.cookies();
    expect(refreshedCookies.some((cookie) => cookie.name === 'mb_access')).toBe(true);

    const logout = await page.request.post('/api/auth/logout');
    expect(logout.ok()).toBe(true);

    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/connexion/);
    await expect(page.getByRole('button', { name: 'Se connecter' })).toBeVisible();

    // Une nouvelle connexion repart d'une session propre.
    await loginWithUi(page, account.email, TEST_PASSWORD);
    await expect(page.getByRole('heading', { name: 'Votre espace ModelBénin' })).toBeVisible();
  });
});
