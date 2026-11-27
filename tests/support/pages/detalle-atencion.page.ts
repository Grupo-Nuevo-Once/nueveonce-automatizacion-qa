import { Page, Locator, expect } from '@playwright/test';

/**
 * Datos del triaje. Obligatorios para finalizar: diagnóstico + prioridad + tipo
 * de servicio. Los textos libres (motivo, antecedentes, otros diagnósticos) son
 * opcionales. Alergias y "equipo especial" se omiten a propósito (opcionales en
 * la UI y con componentes más frágiles; no bloquean "Finalizar triaje").
 */
export interface DatosTriaje {
  motivo?: string;
  antecedentes?: string;
  diagnostico: { busqueda: string; opcion: string | RegExp };
  otrosDiagnosticos?: string;
  prioridad: string | RegExp; // opción tipo "P3Urgencia"
  tipoServicio: string | RegExp; // opción tipo "TLM — Telemedicina"
}

/**
 * Page Object del "Detalle de atención" de SIGNO (staging).
 * Ruta: #/attentions/<uuid>
 *
 * Al crear una atención, SIGNO navega directo a este detalle. Aquí se inicia el
 * triaje, se diligencia el formulario clínico, se guardan los cambios y se
 * finaliza (lo que inicia el servicio).
 *
 * Selectores verificados en vivo:
 * - start-triage-gate / triage-form (testids).
 * - Textos del triaje: textbox por nombre accesible (Motivo de consulta,
 *   Antecedentes relevantes, Otros diagnósticos).
 * - Diagnóstico principal: abre un DIÁLOGO; se filtra por el placeholder y se
 *   elige el código como BOTÓN dentro del diálogo ("N01 — Cefalea").
 * - Prioridad y Tipo de servicio: botones que abren un DIÁLOGO con las opciones
 *   como botones ("P3Urgencia", "TLM — Telemedicina"...).
 * - "Guardar cambios" / "Finalizar triaje" van al pie del detalle. Finalizar se
 *   habilita solo con diagnóstico + prioridad + tipo de servicio; al pulsarlo
 *   aparece el toast "Servicio iniciado".
 */
export class DetalleAtencionPage {
  readonly page: Page;

  readonly startTriageGate: Locator; // "Atención pendiente de triaje"
  readonly iniciarTriajeBtn: Locator;
  readonly triageForm: Locator;
  readonly guardarCambiosBtn: Locator;
  readonly finalizarTriajeBtn: Locator;
  readonly cancelarAtencionBtn: Locator;

  // Campos del formulario de triaje.
  readonly motivoInput: Locator;
  readonly antecedentesInput: Locator;
  readonly otrosDiagnosticosInput: Locator;
  readonly diagnosticoInput: Locator; // placeholder; abre el diálogo de diagnósticos
  readonly prioridadTrigger: Locator;
  readonly tipoServicioTrigger: Locator;

  constructor(page: Page) {
    this.page = page;

    this.startTriageGate = page.getByTestId('start-triage-gate');
    this.iniciarTriajeBtn = page.getByRole('button', { name: /Iniciar triaje/i });
    this.triageForm = page.getByTestId('triage-form');
    this.guardarCambiosBtn = page.getByRole('button', { name: 'Guardar cambios' });
    this.finalizarTriajeBtn = page.getByRole('button', { name: 'Finalizar triaje' });
    this.cancelarAtencionBtn = page.getByRole('button', { name: /Cancelar atención/i });

    this.motivoInput = page.getByRole('textbox', { name: 'Motivo de consulta' });
    this.antecedentesInput = page.getByRole('textbox', { name: 'Antecedentes relevantes' });
    this.otrosDiagnosticosInput = page.getByRole('textbox', { name: 'Otros diagnósticos' });
    this.diagnosticoInput = page.getByPlaceholder('Escribe para buscar un diagnóstico...');
    this.prioridadTrigger = page.getByRole('button', { name: 'Prioridad', exact: true });
    this.tipoServicioTrigger = page.getByRole('button', { name: 'Tipo de servicio sugerido' });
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

  /**
   * Selecciona el diagnóstico principal. El campo abre un diálogo; se escribe en
   * el buscador y se elige el código como botón dentro del diálogo.
   */
  async seleccionarDiagnostico(busqueda: string, opcion: string | RegExp): Promise<void> {
    await this.diagnosticoInput.click();
    await this.diagnosticoInput.fill(busqueda);
    await this.page
      .getByRole('dialog')
      .getByRole('button', { name: opcion })
      .first()
      .click();
  }

  /** Abre un desplegable (prioridad / tipo de servicio) y elige la opción (botón del diálogo). */
  private async elegirEnDialogo(trigger: Locator, opcion: string | RegExp): Promise<void> {
    await trigger.click();
    await this.page
      .getByRole('dialog')
      .getByRole('button', { name: opcion })
      .first()
      .click();
  }

  async seleccionarPrioridad(opcion: string | RegExp): Promise<void> {
    await this.elegirEnDialogo(this.prioridadTrigger, opcion);
  }

  async seleccionarTipoServicio(opcion: string | RegExp): Promise<void> {
    await this.elegirEnDialogo(this.tipoServicioTrigger, opcion);
  }

  /**
   * Diligencia el formulario de triaje. Requeridos para finalizar: diagnóstico,
   * prioridad y tipo de servicio.
   */
  async diligenciarTriaje(d: DatosTriaje): Promise<void> {
    if (d.motivo) await this.motivoInput.fill(d.motivo);
    if (d.antecedentes) await this.antecedentesInput.fill(d.antecedentes);
    await this.seleccionarDiagnostico(d.diagnostico.busqueda, d.diagnostico.opcion);
    if (d.otrosDiagnosticos) await this.otrosDiagnosticosInput.fill(d.otrosDiagnosticos);
    await this.seleccionarPrioridad(d.prioridad);
    await this.seleccionarTipoServicio(d.tipoServicio);
  }

  /** Guarda los cambios del triaje. */
  async guardarCambios(): Promise<void> {
    await expect(this.guardarCambiosBtn).toBeEnabled({ timeout: 15_000 });
    await this.guardarCambiosBtn.click();
  }

  /**
   * Finaliza el triaje e inicia el servicio. "Finalizar triaje" solo se habilita
   * con diagnóstico + prioridad + tipo de servicio; al pulsarlo aparece el toast
   * "Servicio iniciado".
   */
  async finalizarTriaje(): Promise<void> {
    await expect(this.finalizarTriajeBtn).toBeEnabled({ timeout: 15_000 });
    await this.finalizarTriajeBtn.click();
    await expect(this.page.getByText('Servicio iniciado', { exact: false }).first()).toBeVisible({
      timeout: 15_000,
    });
  }
}
