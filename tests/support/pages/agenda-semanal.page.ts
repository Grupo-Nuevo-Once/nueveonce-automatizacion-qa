import { Page, Locator, expect } from '@playwright/test';
import { irARuta } from '../helpers';

/**
 * Page Object del módulo Especialistas → "Agenda semanal".
 * Ruta: #/appointments/agenda-board
 *
 * Tablero semanal por especialidad/doctor (Lun–Dom) con cupos libres
 * ("+N libres") y las citas AGENDADAS. Carga de forma asíncrona
 * (muestra "Cargando la agenda de la semana..." antes de la grilla).
 */
export class AgendaSemanalPage {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  get titulo(): Locator {
    // La SPA renderiza el título visible y una copia oculta (sr-only) para
    // lectores de pantalla; nos quedamos solo con el visible.
    return this.page
      .getByRole('heading', { name: /agenda semanal/i })
      .and(this.page.locator(':not(.sr-only)'));
  }

  get botonHoy(): Locator {
    return this.page.getByRole('button', { name: /^hoy$/i });
  }

  async goto(): Promise<void> {
    await irARuta(this.page, '#/appointments/agenda-board');
  }

  /** Espera a que el tablero termine de cargar y valida la grilla semanal. */
  async expectCargado(): Promise<void> {
    await expect(this.titulo).toBeVisible({ timeout: 20_000 });
    await expect(this.botonHoy).toBeVisible();
    // El indicador de carga debe desaparecer.
    await expect(this.page.getByText(/cargando la agenda de la semana/i)).toBeHidden({
      timeout: 20_000,
    });
    // La grilla muestra los días y los cupos libres.
    await expect(this.page.getByText('Lun', { exact: true })).toBeVisible();
    await expect(this.page.getByText(/\+\d+\s*libres/i).first()).toBeVisible({ timeout: 15_000 });
  }
}
