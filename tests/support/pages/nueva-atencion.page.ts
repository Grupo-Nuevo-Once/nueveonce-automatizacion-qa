import { Page, Locator, expect } from '@playwright/test';

/**
 * Page Object del formulario "Nueva atención" de SIGNO (staging).
 * Ruta: #/attentions/new
 *
 * El formulario expone data-testid estables (verificados en vivo); donde no hay
 * testid se usan roles/placeholders/textos. Defaults confirmados: "Médica" y
 * "¿Vida en peligro? = No" vienen seleccionados; la prioridad es opcional y
 * "Crear atención" se habilita con paciente + cobertura.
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

  // --- Prioridad (opcional) ---
  readonly prioritySelector: Locator;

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

    this.prioritySelector = page.getByTestId('priority-selector');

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
   * así que basta el número; pasa `tipoDocumento` si necesitas cambiarlo.
   * Al encontrarlo, SIGNO despliega el panel "Datos del paciente".
   */
  async buscarPaciente(numero: string, tipoDocumento?: string): Promise<void> {
    if (tipoDocumento) {
      await this.docTypeTrigger.click();
      await this.page.getByRole('option', { name: new RegExp(tipoDocumento, 'i') }).click();
    }
    await this.numeroInput.fill(numero);
    await this.buscarBtn.first().click();
    // El panel de datos del paciente aparece cuando el documento existe.
    await expect(this.patientDetail).toBeVisible({ timeout: 15_000 });
  }

  /** Verifica que el paciente mostrado coincide con el texto esperado. */
  async verificarPaciente(textoEsperado: string | RegExp): Promise<void> {
    await expect(this.patientDetail).toContainText(textoEsperado);
  }

  /**
   * Selecciona una cobertura de la lista. Las válidas aparecen con la etiqueta
   * "Válida" pegada al nombre, así que se busca por REGEX (no por string exacto).
   * Ej.: /GRUPO NUEVE ONCE.*CAPITADO PREMIUM/i.
   */
  async seleccionarCobertura(nombre: RegExp): Promise<void> {
    await this.coberturaTrigger.click();
    await this.page.getByRole('button', { name: nombre }).first().click();
  }

  /** Marca/desmarca VIP (opcional en el happy path). */
  async marcarVip(valor = true): Promise<void> {
    const marcado = await this.vipToggle.isChecked();
    if (marcado !== valor) await this.vipToggle.setChecked(valor);
  }

  /** Envía la atención a la cola del médico. */
  async crearAtencion(): Promise<void> {
    await expect(this.crearAtencionBtn).toBeEnabled();
    await this.crearAtencionBtn.click();
  }
}
