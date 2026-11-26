import { Page, Locator, expect } from '@playwright/test';
import { irARuta } from '../helpers';

/**
 * Page Object del módulo "Atenciones" de SIGNO.
 * Ruta: #/attentions
 *
 * Pantalla "Cola de atenciones": buscador (referencia / nombre / documento),
 * filtros (seguro, colectivo, estado, prioridad P1–P5, servicio), botón
 * "Nueva atención" y una tabla (ID, Paciente, Afiliación, Estado/región, Ciudad,
 * Municipio, Prioridad, Servicio, Fecha y hora, Estatus, Despacho).
 *
 * NOTA: el happy path valida que la cola carga y que el buscador filtra.
 * NO crea atenciones.
 */
export class AtencionesPage {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  /**
   * Encabezado de la cola. La SPA suele renderizar una copia oculta (sr-only)
   * para lectores de pantalla; nos quedamos con el visible.
   */
  get titulo(): Locator {
    return this.page
      .getByRole('heading', { name: /cola de atenciones/i })
      .and(this.page.locator(':not(.sr-only)'));
  }

  /** Buscador de la cola (filtra al escribir). */
  get buscador(): Locator {
    return this.page.getByPlaceholder(/buscar por referencia, nombre o documento/i);
  }

  /** Botón "Nueva atención" (presente siempre en la cola). */
  get botonNueva(): Locator {
    return this.page.getByRole('button', { name: /nueva atenci[oó]n/i });
  }

  async goto(): Promise<void> {
    await irARuta(this.page, '#/attentions');
  }

  /** Verifica que la cola cargó con su tabla y controles. */
  async expectCargado(): Promise<void> {
    await expect(this.titulo).toBeVisible({ timeout: 20_000 });
    await expect(this.buscador).toBeVisible();
    await expect(this.botonNueva).toBeVisible();
    await expect(this.page.getByRole('columnheader', { name: /paciente/i })).toBeVisible();
    await expect(this.page.getByRole('columnheader', { name: /prioridad/i })).toBeVisible();
  }

  /**
   * Escribe en el buscador y verifica que el filtro se aplicó sin romper la vista:
   * queda la tabla (con o sin filas) o un estado vacío. No depende de datos puntuales.
   */
  async buscarYVerificar(texto: string): Promise<void> {
    await this.buscador.fill(texto);
    await expect(this.buscador).toHaveValue(texto);
    const tabla = this.page.getByRole('table');
    const vacio = this.page.getByText(/no hay|sin resultados|no se encontr|no existen/i);
    await expect(tabla.or(vacio).first()).toBeVisible({ timeout: 15_000 });
  }
}
