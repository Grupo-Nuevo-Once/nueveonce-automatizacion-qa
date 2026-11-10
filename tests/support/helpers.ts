import { Page } from '@playwright/test';

/**
 * Navega a una ruta hash de SIGNO (SPA) y sortea el aviso
 * "No se pudo cargar esta sección" que aparece a veces tras un deploy.
 *
 * Úsalo en el goto() de cada page object del módulo Especialistas.
 */
export async function irARuta(page: Page, hashRoute: string): Promise<void> {
  await page.goto(hashRoute);

  const avisoRecarga = page.getByText(/no se pudo cargar esta secci[oó]n/i);
  if (await avisoRecarga.isVisible().catch(() => false)) {
    await page.getByRole('button', { name: /recargar la p[aá]gina/i }).click();
  }
}
