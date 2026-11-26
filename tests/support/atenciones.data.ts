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
