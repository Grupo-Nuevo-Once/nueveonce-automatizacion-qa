import { Page, Locator, expect } from '@playwright/test';
import { irARuta } from '../helpers';

/**
 * Page Object del módulo Especialistas → "Calendario" (Calendario de Citas).
 * Ruta: #/appointments/calendar
 *
 * Vista con filtros (doctor/especialidad), alternador SEMANA/DÍA, navegación
 * de semana + "Hoy", y una grilla Lun–Dom con las citas reservadas.
 */
export class CalendarioPage {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  get titulo(): Locator {
    // La SPA renderiza el título visible y una copia oculta (sr-only) para
    // lectores de pantalla; nos quedamos solo con el visible.
    return this.page
      .getByRole('heading', { name: /calendario de citas/i })
      .and(this.page.locator(':not(.sr-only)'));
  }

  get botonSemana(): Locator {
    // El alternador Semana/Día son enlaces (navegan por hash), no botones.
    return this.page.getByRole('link', { name: /^semana$/i });
  }

  get botonDia(): Locator {
    return this.page.getByRole('link', { name: /^d[ií]a$/i });
  }

  get botonHoy(): Locator {
    return this.page.getByRole('button', { name: /^hoy$/i });
  }

  async goto(): Promise<void> {
    await irARuta(this.page, '#/appointments/calendar');
  }

  /** Verifica que la vista de calendario (semana) cargó con sus controles. */
  async expectCargado(): Promise<void> {
    await expect(this.titulo).toBeVisible({ timeout: 20_000 });
    await expect(this.botonSemana).toBeVisible();
    await expect(this.botonDia).toBeVisible();
    await expect(this.botonHoy).toBeVisible();
    // Encabezados de la grilla semanal.
    await expect(this.page.getByText('Lun', { exact: true })).toBeVisible();
    await expect(this.page.getByText('Dom', { exact: true })).toBeVisible();
  }

  /** Vuelve a la semana actual y valida que la grilla sigue visible. */
  async irAHoy(): Promise<void> {
    await this.botonHoy.click();
    await expect(this.page.getByText('Lun', { exact: true })).toBeVisible();
  }
}
