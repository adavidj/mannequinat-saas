import { expect, type Page } from '@playwright/test';

import { adminEmail, adminPassword, adminTotpSecret } from './env';
import { generateTotp } from './totp';

/** Remplit et soumet le formulaire de connexion jusqu'au tableau de bord. */
export async function loginWithUi(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/connexion');
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await page.waitForURL((url) => url.pathname === '/dashboard');
}

/**
 * Connexion administrateur : le mot de passe ouvre un défi 2FA. Le secret est
 * fourni par le seed (`ADMIN_TOTP_SECRET`) ; si le compte n'est pas encore
 * enrôlé, le secret affiché par l'écran d'activation est réutilisé.
 */
export async function loginAdminWithUi(page: Page): Promise<void> {
  await page.goto('/connexion');
  await page.locator('#email').fill(adminEmail());
  await page.locator('#password').fill(adminPassword());
  await page.getByRole('button', { name: 'Se connecter' }).click();

  const codeInput = page.locator('#two-factor-code');
  await expect(codeInput).toBeVisible();

  const setupButton = page.getByRole('button', { name: 'Activer la double authentification' });
  const setupRequired = await setupButton.isVisible();
  let secret = adminTotpSecret();

  if (setupRequired) {
    const displayedSecret = page.locator('code').first();
    await expect(displayedSecret).toBeVisible();
    secret = (await displayedSecret.textContent())?.trim() ?? secret;
    // Le secret enrôlé remplace celui du seed pour les connexions suivantes.
    process.env.ADMIN_TOTP_SECRET = secret;
  }

  await codeInput.fill(generateTotp(secret));
  await page
    .getByRole('button', { name: /Activer la double authentification|Valider le code/ })
    .click();
  await page.waitForURL((url) => url.pathname === '/dashboard');
}

/**
 * Inscription d'un modèle via les écrans réels, puis clic sur le lien de
 * vérification affiché en développement. Retourne l'adresse utilisée.
 */
export async function registerModelWithUi(
  page: Page,
  account: { email: string; password: string; birthDate?: string },
): Promise<void> {
  await page.goto('/inscription');
  await page.locator('#role').selectOption('MODELE');
  await page.locator('#email').fill(account.email);
  await page.locator('#password').fill(account.password);
  await page.locator('#birthDate').fill(account.birthDate ?? '1995-05-05');
  await page.getByRole('button', { name: 'Créer mon compte' }).click();

  const verifyLink = page.getByRole('link', { name: 'Vérifier mon adresse e-mail' });
  await expect(verifyLink).toBeVisible();
  const href = await verifyLink.getAttribute('href');
  if (!href) {
    throw new Error("Le lien de vérification d'e-mail est absent de l'écran d'inscription.");
  }

  await page.goto(href);
  await expect(page.getByText('Adresse e-mail vérifiée avec succès.')).toBeVisible();
  // L'inscription ouvre déjà une session : on revient à l'espace personnel
  // sans redemander le mot de passe.
  await page.goto('/dashboard');
}
