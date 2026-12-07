import { readFile } from 'node:fs/promises';

import { expect, test } from './fixtures';
import { createVerifiedAccount } from './helpers/api';
import { loginWithUi } from './helpers/ui';

test.describe('Parcours 5 — export et suppression du compte', () => {
  test('le modèle télécharge ses données puis supprime définitivement son compte', async ({
    page,
    request,
  }) => {
    const account = await createVerifiedAccount(request, { role: 'MODELE' });

    await loginWithUi(page, account.email, account.password);
    await page.goto('/dashboard/compte');

    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Télécharger mes données' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^modelbenin-donnees-.*\.json$/);

    const filePath = await download.path();
    expect(filePath).toBeTruthy();
    const exported = await readFile(filePath!, 'utf8');
    expect(exported).toContain(account.email);

    await page.locator('#delete-password').fill(account.password);
    await page.locator('#delete-confirmation').fill('SUPPRIMER');
    page.once('dialog', (dialog) => void dialog.accept());
    await page.getByRole('button', { name: 'Supprimer définitivement mon compte' }).click();

    await page.waitForURL(/\/connexion\?compte=supprime/);
    await expect(page.getByText('Votre compte a bien été supprimé.')).toBeVisible();

    // Les identifiants ne permettent plus de rouvrir une session.
    await page.locator('#email').fill(account.email);
    await page.locator('#password').fill(account.password);
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(page.getByText('Identifiants incorrects.')).toBeVisible();
  });
});
