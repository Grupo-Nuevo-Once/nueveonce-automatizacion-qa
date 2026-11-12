import { type Page, type Locator, expect } from '@playwright/test';

/**
 * Page Object del login de la app del paciente (Nueve Once).
 * URL: https://app.staging.nueveonce.com/login
 *
 * Flujo (passwordless / enlace mágico):
 *   1. Identifícate        -> tipo de documento + número -> "Continuar"
 *   2. Verifica tu identidad -> canal "Correo electrónico" -> Cloudflare Turnstile -> "Enviar enlace al correo"
 *   3. Confirmación        -> "Enlace enviado a tu correo"
 *   4. (fuera del POM)     -> leer el enlace en Yopmail y abrirlo -> dashboard
 *
 * Nota: esta app NO usa usuario/contraseña como SIGNO. El "login por correo"
 * entrega un enlace de un solo uso (expira en 15 min) al buzón yopmail del titular.
 */

export type DocType = 'V' | 'E';

export class LoginNueveOncePage {
  readonly page: Page;
  readonly baseUrl: string;

  constructor(
    page: Page,
    baseUrl: string = process.env.APP_STAGING_BASE_URL ?? 'https://app.staging.nueveonce.com',
  ) {
    this.page = page;
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  // ----- Paso 1: Identifícate -----
  get docTypeButton(): Locator {
    return this.page.getByRole('button', { name: 'Seleccionar tipo de documento' });
  }
  get docNumberInput(): Locator {
    // Nombre accesible: "Documento (V)" / "Documento (E)"
    return this.page.getByRole('textbox', { name: /^Documento/ });
  }
  get continueButton(): Locator {
    return this.page.getByRole('button', { name: 'Continuar' });
  }

  // ----- Paso 2: Verifica tu identidad -----
  get verifyHeading(): Locator {
    return this.page.getByRole('heading', { name: 'Verifica tu identidad' });
  }
  get emailChannelRadio(): Locator {
    return this.page.getByRole('radio', { name: /Correo electrónico/ });
  }
  /** Token oculto que Cloudflare Turnstile rellena cuando el reto se resuelve. */
  get turnstileToken(): Locator {
    return this.page.locator('input[name="cf-turnstile-response"]');
  }
  get sendLinkButton(): Locator {
    return this.page.getByRole('button', { name: 'Enviar enlace al correo' });
  }

  // ----- Paso 3: Confirmación -----
  get linkSentHeading(): Locator {
    return this.page.getByRole('heading', { name: 'Enlace enviado a tu correo' });
  }
  get resendLinkButton(): Locator {
    return this.page.getByRole('button', { name: 'Reenviar enlace' });
  }

  // ----- Dashboard (post-login) -----
  get dashboardGreeting(): Locator {
    // Ej.: "Hola, Autopruebas"
    return this.page.getByRole('heading', { name: /^Hola,/ });
  }

  // ---------------------------------------------------------------------------

  async goto(): Promise<void> {
    await this.page.goto(`${this.baseUrl}/login`, { waitUntil: 'domcontentloaded' });
    await expect(this.docNumberInput).toBeVisible();
  }

  async enterDocument(type: DocType, documentNumber: string): Promise<void> {
    await this.selectDocType(type);
    await this.docNumberInput.fill(documentNumber);
  }

  /** Abre el selector de tipo y elige Venezolano (V) o Extranjero (E). */
  async selectDocType(type: DocType): Promise<void> {
    const label = type === 'V' ? 'Venezolano (V)' : 'Extranjero (E)';
    await this.docTypeButton.click();
    await this.page.getByText(label, { exact: true }).click();
  }

  async submitDocument(): Promise<void> {
    await expect(this.continueButton).toBeEnabled();
    await this.continueButton.click();
    await expect(this.verifyHeading).toBeVisible();
  }

  /**
   * El canal "Correo electrónico" es un div[role="radio"] personalizado que NO
   * expone aria-checked y ya viene preseleccionado (es el único canal). Por eso
   * .check() falla con "Clicking the checkbox did not change its state": hace
   * click pero el estado accesible nunca cambia. Hacemos un click explícito solo
   * si no está marcado y no dependemos de aria-checked.
   */
  async chooseEmailChannel(): Promise<void> {
    const radio = this.emailChannelRadio;
    await expect(radio).toBeVisible();
    const yaMarcado = (await radio.getAttribute('aria-checked')) === 'true';
    if (!yaMarcado) {
      await radio.click();
    }
  }

  /**
   * Espera a que Cloudflare Turnstile resuelva el reto (token no vacío).
   *
   * En staging el reto es INTERACTIVO (checkbox "Verifique que es un ser humano"),
   * no el modo managed que pasa solo. En CI la solución robusta es un sitekey de
   * prueba de Turnstile (ver README). Para una corrida local donde un humano marca
   * el checkbox a mano, amplía esta espera con TURNSTILE_WAIT_MS (ms).
   */
  async waitForTurnstile(
    timeout = Number(process.env.TURNSTILE_WAIT_MS ?? 30_000),
  ): Promise<void> {
    await expect
      .poll(
        async () => {
          if ((await this.turnstileToken.count()) === 0) return '';
          return (await this.turnstileToken.inputValue().catch(() => '')) ?? '';
        },
        {
          timeout,
          message:
            'El Turnstile de Cloudflare no se resolvió a tiempo (posible challenge en headless; ver README).',
        },
      )
      .not.toBe('');
  }

  async sendMagicLink(): Promise<void> {
    await expect(this.sendLinkButton).toBeEnabled();
    await this.sendLinkButton.click();
    await expect(this.linkSentHeading).toBeVisible();
  }

  /** Abre el enlace mágico (ya extraído de Yopmail) y confirma el dashboard. */
  async openMagicLink(magicLink: string): Promise<void> {
    await this.page.goto(magicLink, { waitUntil: 'domcontentloaded' });
    await expect(this.dashboardGreeting).toBeVisible({ timeout: 20_000 });
  }

  /** True si hay sesión de Supabase en localStorage (sb-<ref>-auth-token). */
  async hasActiveSession(): Promise<boolean> {
    return this.page.evaluate(() =>
      Object.keys(window.localStorage).some((k) => /^sb-.*-auth-token$/.test(k)),
    );
  }
}
