/**
 * Datos de prueba compartidos por las suites de Atenciones (SIGNO staging).
 * Paciente de QA con coberturas válidas en SIGNO.
 */
export const PACIENTE = {
  tipoDocumento: 'Cédula Nacional', // valor por defecto del formulario
  documento: '7079765',
  nombreEnCola: 'AUTOPRUEBAS', // texto visible en la celda de la cola
  identificacion: /AUTOPRUEBAS/i, // nombre en el panel "Datos del paciente" (va partido Nombre/Apellido)
};

// Las coberturas válidas traen "Válida" pegada al nombre en la UI, así que se
// busca por REGEX (no por string exacto).
export const COBERTURA = /GRUPO NUEVE ONCE.*CAPITADO PREMIUM/i;

export const DIRECCION = {
  estado: 'Distrito Capital',
  ciudad: 'Caracas',
  municipio: 'Libertador',
  descripcion: 'QA Automatización - dirección de servicio',
};

export const CONTACTO = {
  tipo: 'Teléfono' as const,
  valor: '+573001234567',
};

// Datos del triaje (valores verificados en vivo contra el formulario de SIGNO).
// Obligatorios para habilitar "Finalizar triaje": diagnóstico + prioridad + tipo de servicio.
// Las opciones de prioridad vienen como "P3Urgencia" y las de tipo como "TLM — Telemedicina"
// (guion largo), por eso se buscan por REGEX.
export const TRIAJE = {
  motivo: 'Prueba QA automatización - triaje',
  antecedentes: 'Sin antecedentes de importancia (prueba QA)',
  diagnostico: { busqueda: 'cefalea', opcion: /N01\s*[—-]\s*Cefalea/i }, // botón "N01 — Cefalea"
  otrosDiagnosticos: 'Ninguno adicional (prueba QA)',
  prioridad: /P3/, // opción "P3Urgencia"
  tipoServicio: /TLM.*Telemedicina/i, // opción "TLM — Telemedicina"
};
