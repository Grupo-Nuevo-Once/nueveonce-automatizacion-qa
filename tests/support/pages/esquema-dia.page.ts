import { Page, Locator, expect } from '@playwright/test';
import { irARuta } from '../helpers';

/**
 * Page Object del módulo Especialistas → "Esquema del día".
 * Ruta: #/appointments/calendar/day
 *
 * Vista por día con contadores (AGENDADAS/LIBRES), filtros
 * (doctor/especialidad/modalidad), navegación por día + "Hoy" y bloques de
 * horario por doctor ("HH:MM a HH:MM") con sus cupos libres.
 */
export class EsquemaDiaPage {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  get titulo(): Locator {
    // La SPA renderiza el título visible y una copia oculta (sr-only) para
    // lectores de pantalla; nos quedamos solo con el visible.
    return this.page
      .getByRole('heading', { name: /esquema del d[ií]a/i })
      .and(this.page.locator(':not(.sr-only)'));
  }

  get botonHoy(): Locator {
    return this.page.getByRole('button', { name: /^hoy$/i });
  }

  /** Primer bloque de horario del día (texto tipo "07:30 a 22:00"). */
  get primerBloque(): Locator {
    return this.page.getByText(/\d{1,2}:\d{2}\s*a\s*\d{1,2}:\d{2}/).first();
  }

  async goto(): Promise<void> {
    await irARuta(this.page, '#/appointments/calendar/day');
  }

  /** Verifica que la vista del día cargó con sus bloques y contadores. */
  async expectCargado(): Promise<void> {
    await expect(this.titulo).toBeVisible({ timeout: 20_000 });
    await expect(this.botonHoy).toBeVisible();
    await expect(this.page.getByText(/libres/i).first()).toBeVisible();
    await expect(this.primerBloque).toBeVisible({ timeout: 15_000 });
  }
}
