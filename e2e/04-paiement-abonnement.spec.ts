import { expect, test } from './fixtures';
import { createVerifiedAccount } from './helpers/api';
import { API_URL } from './helpers/env';
import { loginWithUi } from './helpers/ui';

test.describe('Parcours 4 — paiement simulé, webhook et abonnement', () => {
  test('un modèle souscrit Premium, confirme le paiement et résilie', async ({ page, request }) => {
    const account = await createVerifiedAccount(request, { role: 'MODELE' });

    await loginWithUi(page, account.email, account.password);
    await page.goto('/dashboard/abonnement');

    await expect(page.getByText('Mode démonstration.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Mon abonnement' })).toBeVisible();

    await page.getByRole('button').filter({ hasText: 'Modèle Premium' }).first().click();
    await page.getByRole('button', { name: 'Souscrire' }).click();

    await expect(page.getByText('Paiement en attente')).toBeVisible();
    await page.getByRole('button', { name: 'Confirmer le paiement' }).click();
    await expect(page.getByText('Paiement confirmé : votre abonnement est actif.')).toBeVisible();
    await expect(page.getByText('Formule actuelle')).toBeVisible();
    await expect(page.getByText('Modèle Premium').first()).toBeVisible();

    // Un webhook sans référence connue est acquitté sans activer de droits :
    // le traitement reste idempotent et ne casse pas le prestataire.
    const webhook = await request.post(`${API_URL}/billing/webhooks/fedapay`, {
      data: { name: 'transaction.approved', reference: `inconnue-${Date.now()}` },
    });
    expect(webhook.status()).toBe(200);
    expect(await webhook.json()).toMatchObject({ ok: true, processed: false });

    page.once('dialog', (dialog) => void dialog.accept());
    await page.getByRole('button', { name: /Résilier l.abonnement/ }).click();
    await expect(page.getByText(/Abonnement résilié/)).toBeVisible();
  });
});
