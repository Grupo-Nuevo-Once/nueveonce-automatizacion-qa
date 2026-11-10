import { Page, Locator, expect } from '@playwright/test';
import { irARuta } from '../helpers';

/**
 * Page Object del módulo Especialistas → "Sedes" (Sedes de Atención).
 * Ruta: #/appointments/venues
 *
 * Catálogo con buscador, botón "Nueva sede" y tabla
 * (Nombre, Descripción, Dirección, Estado, Acciones).
 *
 * NOTA: el happy path valida el listado y la búsqueda. NO crea sedes.
 */
export class SedesPage {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  get titulo(): Locator {
    return this.page.getByRole('heading', { name: /sedes de atenci[oó]n/i });
  }

  get buscador(): Locator {
    return this.page.getByPlaceholder(/buscar sede/i);
  }

  get botonNueva(): Locator {
    return this.page.getByRole('button', { name: /nueva sede/i });
  }

  async goto(): Promise<void> {
    await irARuta(this.page, '#/appointments/venues');
  }

  /** Verifica que el catálogo cargó con su tabla y controles. */
  async expectCargado(): Promise<void> {
    await expect(this.titulo).toBeVisible({ timeout: 20_000 });
    await expect(this.buscador).toBeVisible();
    await expect(this.botonNueva).toBeVisible();
    await expect(this.page.getByRole('columnheader', { name: /nombre/i })).toBeVisible();
  }

  /** Filtra el catálogo por texto y valida que la fila esperada queda visible. */
  async buscarYVerFila(texto: string, nombreFila: string): Promise<void> {
    await this.buscador.fill(texto);
    const patron = new RegExp(nombreFila.replace(/\s+/g, '\\s+'), 'i');
    await expect(this.page.getByRole('row', { name: patron }).first()).toBeVisible({
      timeout: 15_000,
    });
  }
}
