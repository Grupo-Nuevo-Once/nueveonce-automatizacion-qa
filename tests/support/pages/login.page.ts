import { Page, Locator, expect } from '@playwright/test';

/**
 * Page Object del login de SIGNO.
 *
 * SIGNO es una SPA con enrutamiento por hash (#/). Cuando no hay sesión, la app
 * redirige al formulario de login; cuando la hay, cae en el Dashboard.
 *
 * Los selectores son resilientes a propósito (cubren email/username, formControlName,
 * placeholder, etc.) para no depender de un único atributo. Si la estructura real del
 * formulario difiere, ajusta aquí: es el único punto a tocar.
 */
export class LoginPage {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  /**
   * Campo de correo. Form real de SIGNO: <input type="email"> (label "CORREO ELECTRÓNICO").
   * No usamos getByLabel: el <form> tiene aria-label "Iniciar sesión con correo y contraseña",
   * que haría match con el formulario entero en vez del input.
   */
  get userInput(): Locator {
    return this.page.locator('input[type="email"]').first();
  }

  /** Campo de contraseña. Form real: <input type="password"> (label "CONTRASEÑA"). */
  get passwordInput(): Locator {
    return this.page.locator('input[type="password"]').first();
  }

  /**
   * Botón "INGRESAR" del login nativo (correo + clave).
   * OJO: no confundir con "Ingresar con Google" (type="button"); por eso apuntamos
   * al submit nativo, no a cualquier botón que contenga "ingresar".
   */
  get submitButton(): Locator {
    return this.page
      .getByRole('button', { name: 'INGRESAR', exact: true })
      .or(this.page.locator('button[type="submit"]'))
      .first();
  }

  /** Abre la app y espera a que aparezca el formulario de login. */
  async goto(): Promise<void> {
    await this.page.goto('/');
    await this.passwordInput.waitFor({ state: 'visible', timeout: 30_000 });
  }

  /** Ingresa usuario y clave y envía el formulario. */
  async login(username: string, password: string): Promise<void> {
    await this.userInput.fill(username);
    await this.passwordInput.fill(password);
    await this.submitButton.click();
  }

  /**
   * Verifica que la sesión quedó iniciada.
   * Señales capturadas del Dashboard real de SIGNO: el encabezado "Dashboard"
   * y el botón "Cerrar sesión" del menú lateral.
   */
  async expectLoggedIn(): Promise<void> {
    // Tras un login válido, SIGNO cae en el Dashboard (#/). Verificamos su encabezado.
    await expect(this.page.getByRole('heading', { name: 'Dashboard' }).first()).toBeVisible({
      timeout: 20_000,
    });
    // Y confirmamos que ya no estamos en la pantalla de login.
    await expect(this.page.locator('input[type="password"]')).toHaveCount(0);
  }
}
