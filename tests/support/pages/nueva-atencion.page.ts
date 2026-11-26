import { Page, Locator, expect } from '@playwright/test';

/**
 * Page Object del formulario "Nueva atención" de SIGNO (staging).
 * Ruta: #/attentions/new
 *
 * Usa los data-testid reales del formulario (verificados en vivo); donde no hay
 * testid se usan roles/placeholders/aria-label/textos. Defaults confirmados:
 * "Médica" y "¿Vida en peligro? = No" vienen marcados; la prioridad es opcional
 * y "Crear atención" se habilita con paciente + cobertura.
 */
export class NuevaAtencionPage {
  readonly page: Page;

  // --- Tipo de atención ---
  readonly tipoMedica: Locator; // seleccionado por defecto
  readonly tipoAquiContigo: Locator;

  // --- Pre-triaje (opcional) ---
  readonly vidaEnPeligroSi: Locator;
  readonly vidaEnPeligroNo: Locator; // seleccionado por defecto

  // --- Buscar paciente ---
  readonly docTypeTrigger: Locator; // botón "Cédula Nacional"
  readonly numeroInput: Locator; // input[name="id_number"]
  readonly buscarBtn: Locator;
  readonly patientCard: Locator; // data-testid="patient-identification-card"
  readonly patientDetail: Locator; // data-testid="patient-detail-panel"

  // --- Cobertura ---
  readonly coberturaTrigger: Locator; // "Selecciona una cobertura..."

  // --- Contactos ---
  readonly agregarContactoBtn: Locator;

  // --- Dirección de servicio ---
  readonly agregarDireccionBtn: Locator; // aparece si el paciente ya tiene direcciones
  readonly guardarDireccionBtn: Locator; // "GUARDAR" del bloque de dirección

  // --- Preparar atención ---
  readonly vipToggle: Locator; // data-testid="prepare-vip-toggle"
  readonly crearAtencionBtn: Locator;

  constructor(page: Page) {
    this.page = page;

    this.tipoMedica = page.getByTestId('attention-type-medical');
    this.tipoAquiContigo = page.getByTestId('attention-type-aquiContigo');

    this.vidaEnPeligroSi = page.getByTestId('pre-triage-life-yes');
    this.vidaEnPeligroNo = page.getByTestId('pre-triage-life-no');

    this.docTypeTrigger = page.getByRole('button', { name: /Cédula Nacional/i });
    this.numeroInput = page.locator('input[name="id_number"]');
    this.buscarBtn = page.getByRole('button', { name: /^buscar$/i });
    this.patientCard = page.getByTestId('patient-identification-card');
    this.patientDetail = page.getByTestId('patient-detail-panel');

    this.coberturaTrigger = page.getByText(/Selecciona una cobertura/i).first();

    this.agregarContactoBtn = page.getByRole('button', { name: /Agregar contacto/i });

    this.agregarDireccionBtn = page.getByRole('button', { name: /Agregar dirección/i });
    this.guardarDireccionBtn = page.getByRole('button', { name: /^GUARDAR$/i });

    this.vipToggle = page.getByTestId('prepare-vip-toggle');
    this.crearAtencionBtn = page.getByRole('button', { name: /crear atenci[oó]n/i });
  }

  /** Abre el formulario de creación directamente por URL (hash routing). */
  async goto(): Promise<void> {
    await this.page.goto('/#/attentions/new');
    await expect(this.tipoMedica).toBeVisible({ timeout: 20_000 });
  }

  /**
   * Busca al paciente por documento. Por defecto el tipo es "Cédula Nacional",
   * así que basta el número. Al encontrarlo, SIGNO despliega "Datos del paciente".
   */
  async buscarPaciente(numero: string, tipoDocumento?: string): Promise<void> {
    if (tipoDocumento) {
      await this.docTypeTrigger.click();
      await this.page.getByRole('option', { name: new RegExp(tipoDocumento, 'i') }).click();
    }
    await this.numeroInput.fill(numero);
    await this.buscarBtn.first().click();
    await expect(this.patientDetail).toBeVisible({ timeout: 15_000 });
  }

  /**
   * Verifica que el paciente encontrado coincide. Se valida contra el panel
   * "Datos del paciente", que aparece solo cuando el documento existe (el nombre
   * va en celdas separadas Nombre/Apellido, así que se pasa el nombre, no "N A").
   */
  async verificarPaciente(textoEsperado: string | RegExp): Promise<void> {
    await expect(this.patientDetail).toContainText(textoEsperado);
  }

  /**
   * Selecciona una cobertura. Las válidas traen "Válida" pegada al nombre, así que
   * se pasa un REGEX (ej.: /GRUPO NUEVE ONCE.*CAPITADO PREMIUM/i).
   */
  async seleccionarCobertura(nombre: string | RegExp): Promise<void> {
    await this.coberturaTrigger.click();
    await this.page.getByRole('button', { name: nombre }).first().click();
  }

  /**
   * Agrega un contacto a la atención. El tipo por defecto es "Teléfono".
   * Pasa `tipo` ("Correo Electrónico", etc.) para cambiarlo.
   */
  async agregarContacto(valor: string, tipo: string = 'Teléfono'): Promise<void> {
    await this.agregarContactoBtn.click();
    if (tipo !== 'Teléfono') {
      await this.page.getByRole('button', { name: /^Teléfono$/i }).last().click();
      await this.page.getByText(tipo, { exact: true }).click();
    }
    // El nuevo contacto es la última fila; su input tiene aria-label="Valor".
    await this.page.getByLabel('Valor').last().fill(valor);
  }

  /**
   * Diligencia la dirección de servicio (combos en cascada Estado→Ciudad→Municipio).
   * Si el paciente ya tiene direcciones guardadas, primero abre "Agregar dirección".
   */
  async diligenciarDireccion(dir: {
    estado: string;
    ciudad: string;
    municipio: string;
    descripcion?: string;
  }): Promise<void> {
    if (await this.agregarDireccionBtn.isVisible().catch(() => false)) {
      await this.agregarDireccionBtn.click();
    }
    await this.seleccionarOpcionGeo('Busca y selecciona un estado...', dir.estado);
    await this.seleccionarOpcionGeo('Busca y selecciona una ciudad...', dir.ciudad);
    await this.seleccionarOpcionGeo('Busca y selecciona un municipio...', dir.municipio);
    if (dir.descripcion) {
      await this.page.getByPlaceholder('Ej. Edificio Sol, piso 3, apto 3B').fill(dir.descripcion);
    }
  }

  /** Guarda la dirección de servicio (botón GUARDAR del bloque). */
  async guardarDireccion(): Promise<void> {
    await expect(this.guardarDireccionBtn).toBeEnabled();
    await this.guardarDireccionBtn.click();
  }

  /**
   * Helper para los combos geográficos: escribe el término y hace click en la
   * opción (estos combos no exponen roles ARIA ni soportan teclado).
   */
  private async seleccionarOpcionGeo(placeholderVacio: string, opcion: string): Promise<void> {
    const input = this.page.getByPlaceholder(placeholderVacio);
    await input.click();
    await input.pressSequentially(opcion, { delay: 40 });
    await this.page.getByText(opcion, { exact: true }).first().click();
  }

  /** Marca/desmarca VIP (opcional en el happy path). */
  async marcarVip(valor = true): Promise<void> {
    const marcado = await this.vipToggle.isChecked();
    if (marcado !== valor) await this.vipToggle.setChecked(valor);
  }

  /** Envía la atención a la cola del médico. Al crear, SIGNO abre el detalle. */
  async crearAtencion(): Promise<void> {
    await expect(this.crearAtencionBtn).toBeEnabled();
    await this.crearAtencionBtn.click();
  }
}
