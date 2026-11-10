import { Page, Locator, expect } from '@playwright/test';
import { irARuta } from '../helpers';

/**
 * Page Object del módulo Especialistas → "Especialidades" (Especialidades Médicas).
 * Ruta: #/appointments/specialties
 *
 * Catálogo con buscador, botón "Nueva especialidad" y tabla
 * (Nombre, Descripción, Orden, Estado, Acciones).
 *
 * NOTA: el happy path valida el listado y la búsqueda. NO crea especialidades
 * (evita acumular registros de prueba en el catálogo).
 */
export class EspecialidadesPage {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  get titulo(): Locator {
    return this.page.getByRole('heading', { name: /especialidades m[eé]dicas/i });
  }

  get buscador(): Locator {
    return this.page.getByPlaceholder(/buscar especialidad/i);
  }

  get botonNueva(): Locator {
    return this.page.getByRole('button', { name: /nueva especialidad/i });
  }

  async goto(): Promise<void> {
    await irARuta(this.page, '#/appointments/specialties');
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
