import { Page, Locator, expect } from '@playwright/test';

/**
 * Page Object del módulo Especialistas → "Agendar cita" de SIGNO.
 *
 * SIGNO es una SPA con enrutamiento por hash (#/). La pantalla de agendamiento
 * vive en #/appointments/schedule y tiene dos pasos:
 *   1) "Paciente y cobertura": busca al paciente por documento y valida su plan.
 *   2) "Horario": modalidad + especialidad + slot, y confirma la cita.
 *
 * Los selectores son resilientes a propósito (rol/placeholder/texto en vez de
 * clases volátiles). Si la estructura real cambia, ajusta aquí: es el único punto a tocar.
 */
export class CitasEspecialistasPage {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  // --------------------------- Locators (paso 1) ---------------------------

  /** Campo "Ingresar número" para buscar al paciente por documento. */
  get numeroDocumentoInput(): Locator {
    return this.page.getByPlaceholder('Ingresar número');
  }

  /** Botón "BUSCAR" (nombre accesible insensible a mayúsculas). */
  get buscarButton(): Locator {
    return this.page.getByRole('button', { name: /buscar/i });
  }

  /** Botón "Continuar al horario" (se habilita al seleccionar la persona). */
  get continuarButton(): Locator {
    return this.page.getByRole('button', { name: /continuar al horario/i });
  }

  // --------------------------- Locators (paso 2) ---------------------------

  /**
   * Trigger del selector de especialidad. Antes de elegir, su placeholder es
   * "Selecciona la especialidad..."; al abrirlo despliega un popover (Radix).
   */
  get especialidadTrigger(): Locator {
    return this.page.getByPlaceholder(/selecciona la especialidad/i);
  }

  /** Popover Radix que contiene las opciones de especialidad. */
  get especialidadPopover(): Locator {
    return this.page.locator('[data-radix-popper-content-wrapper]');
  }

  /**
   * Slots de horario disponibles: botones con hora (HH:MM) y no deshabilitados.
   * En el DOM son <button aria-pressed="false" aria-disabled="false">HH:MM...</button>.
   */
  get horariosDisponibles(): Locator {
    return this.page
      .locator('button[aria-pressed][aria-disabled="false"]')
      .filter({ hasText: /^\d{1,2}:\d{2}/ });
  }

  /** Botón "AGENDAR CITA" del panel de confirmación (submit nativo). */
  get agendarButton(): Locator {
    return this.page.getByRole('button', { name: /^agendar cita$/i });
  }

  // -------------------------------- Acciones -------------------------------

  /** Abre "Agendar cita" y sortea el aviso "No se pudo cargar esta sección". */
  async goto(): Promise<void> {
    await this.page.goto('/#/appointments/schedule');

    // Tras un deploy, SIGNO a veces muestra "No se pudo cargar esta sección".
    const avisoRecarga = this.page.getByText(/no se pudo cargar esta secci[oó]n/i);
    if (await avisoRecarga.isVisible().catch(() => false)) {
      await this.page.getByRole('button', { name: /recargar la p[aá]gina/i }).click();
    }

    await this.numeroDocumentoInput.waitFor({ state: 'visible', timeout: 30_000 });
  }

  /**
   * Busca al paciente por número de documento (el tipo "Cédula Nacional" ya es
   * el valor por defecto) y espera a que aparezca el resultado.
   */
  async buscarPaciente(numeroDocumento: string): Promise<void> {
    await this.numeroDocumentoInput.fill(numeroDocumento);
    await this.buscarButton.click();
    await expect(this.page.getByText(/paciente encontrado/i)).toBeVisible({ timeout: 15_000 });
  }

  /**
   * Selecciona la tarjeta del paciente por su nombre. El click burbujea al
   * handler del contenedor, así que no depende de que la tarjeta sea <button>.
   */
  async seleccionarPaciente(nombre: string): Promise<void> {
    const patron = new RegExp(nombre.replace(/\s+/g, '\\s+'), 'i');
    await this.page.getByText(patron).first().click();
  }

  /**
   * SIGNO ahora exige elegir una póliza antes de continuar. Selecciona por nombre
   * (default: GRUPO NUEVE ONCE). Las pólizas "Sin cobertura" vienen deshabilitadas.
   */
  async seleccionarPoliza(nombrePoliza = 'GRUPO NUEVE ONCE'): Promise<void> {
    const patron = new RegExp(nombrePoliza.replace(/\s+/g, '\\s+'), 'i');
    await this.page.getByRole('radio', { name: patron }).first().click();
  }

  /** Pasa al paso de horario. */
  async continuarAHorario(): Promise<void> {
    await expect(this.continuarButton).toBeEnabled();
    await this.continuarButton.click();
    await expect(this.page.getByText(/paciente seleccionado/i)).toBeVisible();
  }

  /** Selecciona la modalidad de atención (p. ej. "Virtual" o "Presencial"). */
  async seleccionarModalidad(modalidad: 'Virtual' | 'Presencial'): Promise<void> {
    await this.page.getByRole('button', { name: new RegExp(`^${modalidad}$`, 'i') }).click();
  }

  /** Abre el selector de especialidad y elige la PRIMERA disponible (dinámico). */
  async seleccionarPrimeraEspecialidad(): Promise<void> {
    await this.especialidadTrigger.click();
    await expect(this.especialidadPopover).toBeVisible();
    await this.especialidadPopover.getByRole('button').filter({ hasText: /\S/ }).first().click();
  }

  /** Elige el PRIMER horario disponible de la agenda (dinámico). */
  async seleccionarPrimerHorario(): Promise<void> {
    await expect(this.horariosDisponibles.first()).toBeVisible({ timeout: 20_000 });
    await this.horariosDisponibles.first().click();
  }

  /** Confirma el resumen y agenda la cita. */
  async confirmarCita(): Promise<void> {
    await expect(this.page.getByText(/confirmar la cita/i)).toBeVisible();
    await expect(this.page.getByText(/la cita queda sin pendientes/i)).toBeVisible();
    await expect(this.agendarButton).toBeEnabled();
    await this.agendarButton.click();
  }

  /**
   * Verifica que la cita quedó agendada.
   *
   * Señal de éxito confirmada en staging: aparece un toast "Cita agendada." y el
   * formulario se reinicia (vuelve al paso "Paciente y cobertura" con el campo vacío).
   */
  async expectCitaAgendada(): Promise<void> {
    // Toast de confirmación.
    await expect(this.page.getByText(/cita agendada/i)).toBeVisible({ timeout: 20_000 });
    // El formulario se reinicia al paso de búsqueda de paciente.
    await expect(this.numeroDocumentoInput).toBeVisible();
  }
}
