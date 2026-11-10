import { Page, Locator, expect } from '@playwright/test';
import { irARuta } from '../helpers';

/**
 * Page Object del módulo Especialistas → "Doctores".
 * Ruta: #/appointments/doctors
 *
 * Catálogo con buscador (por nombre o cédula), botón "Nuevo doctor" y tabla
 * (Nombre, Años de experiencia, Destacado, Estado, Acciones).
 *
 * NOTA: el happy path valida el listado y la búsqueda. NO crea doctores.
 */
export class DoctoresPage {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  get titulo(): Locator {
    return this.page.getByRole('heading', { name: /^doctores$/i }).first();
  }

  get buscador(): Locator {
    return this.page.getByPlaceholder(/buscar por nombre o c[eé]dula/i);
  }

  get botonNuevo(): Locator {
    return this.page.getByRole('button', { name: /nuevo doctor/i });
  }

  async goto(): Promise<void> {
    await irARuta(this.page, '#/appointments/doctors');
  }

  /** Verifica que el catálogo cargó con su tabla y controles. */
  async expectCargado(): Promise<void> {
    await expect(this.titulo).toBeVisible({ timeout: 20_000 });
    await expect(this.buscador).toBeVisible();
    await expect(this.botonNuevo).toBeVisible();
    await expect(this.page.getByRole('columnheader', { name: /nombre/i })).toBeVisible();
  }

  /**
   * Verifica que el buscador filtra, sin depender de un doctor concreto de staging:
   * toma el nombre del primer doctor de la tabla, busca por su primer término y
   * confirma que su fila sigue visible tras filtrar.
   */
  async buscarPrimerDoctorYVerFila(): Promise<void> {
    const tabla = this.page.getByRole('table');
    // Las filas de datos se renderizan como <button>; la primera celda de cada
    // fila es el nombre del doctor. Tomamos ese nombre y buscamos por él.
    const primerNombre = tabla.getByRole('cell').first();
    await expect(primerNombre).toBeVisible({ timeout: 15_000 });
    const nombre = (await primerNombre.innerText()).trim();
    const termino = (nombre.match(/[A-Za-zÁÉÍÓÚÑáéíóúñ]{3,}/) || [nombre])[0];
    await this.buscador.fill(termino);
    await expect(tabla.getByRole('cell', { name: new RegExp(termino, 'i') }).first()).toBeVisible({
      timeout: 15_000,
    });
  }
}
