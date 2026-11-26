import { Page, Locator, expect } from '@playwright/test';

/**
 * Page Object del "Detalle de atención" de SIGNO (staging).
 * Ruta: #/attentions/<uuid>
 *
 * Aquí se inicia/finaliza el triaje. Testids verificados en vivo:
 * start-triage-gate, triage-form, attention-patient-card, attention-coverage-card.
 * Al crear una atención, SIGNO navega directo a este detalle.
 */
export class DetalleAtencionPage {
  readonly page: Page;

  readonly startTriageGate: Locator; // "Atención pendiente de triaje"
  readonly iniciarTriajeBtn: Locator;
  readonly triageForm: Locator;
  readonly finalizarTriajeBtn: Locator;
  readonly cancelarAtencionBtn: Locator;

  constructor(page: Page) {
    this.page = page;

    this.startTriageGate = page.getByTestId('start-triage-gate');
    this.iniciarTriajeBtn = page.getByRole('button', { name: /Iniciar triaje/i });
    this.triageForm = page.getByTestId('triage-form');
    this.finalizarTriajeBtn = page.getByRole('button', { name: /Finalizar triaje/i });
    this.cancelarAtencionBtn = page.getByRole('button', { name: /Cancelar atención/i });
  }

  /** Espera a estar en un detalle de atención (#/attentions/<uuid>). */
  async esperarDetalle(): Promise<void> {
    await this.page.waitForURL(/#\/attentions\/[0-9a-f-]{8}-/i, { timeout: 20_000 });
    await expect(this.startTriageGate).toBeVisible({ timeout: 20_000 });
  }

  /** Inicia el triaje de la atención (habilita el formulario médico). */
  async iniciarTriaje(): Promise<void> {
    await expect(this.iniciarTriajeBtn).toBeVisible();
    await this.iniciarTriajeBtn.click();
  }

  /**
   * Verifica que el triaje quedó iniciado: desaparece el "gate" de pendiente
   * y queda disponible el formulario de triaje.
   */
  async esperarTriajeIniciado(): Promise<void> {
    await expect(this.startTriageGate).toBeHidden({ timeout: 15_000 });
    await expect(this.triageForm).toBeVisible();
  }
}
