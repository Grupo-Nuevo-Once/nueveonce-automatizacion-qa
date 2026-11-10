/**
 * Registro de suites del panel QA.
 * Cada suite mapea a un archivo .spec.ts dentro de /tests.
 * Para agregar una suite nueva: crea su .spec.ts y añade una entrada aquí.
 */
module.exports = [
  {
    id: 'login',
    name: 'Login',
    spec: 'tests/login.spec.ts',
    description: 'Autenticación de usuarios en SIGNO (staging).',
    tags: ['auth', 'smoke'],
    cases: [
      {
        name: 'Ingresar usuario y clave',
        description:
          'Ingresa usuario y clave válidos y verifica que la sesión llega al Dashboard.',
      },
    ],
  },
  {
    id: 'citas-especialistas',
    name: 'Citas - Especialistas',
    spec: 'tests/citas-especialistas.spec.ts',
    description: 'Agendamiento de citas médicas en el módulo de Especialistas de SIGNO (staging).',
    tags: ['citas', 'especialistas', 'smoke'],
    cases: [
      {
        name: 'Agendar cita a paciente afiliado',
        description:
          'Busca al paciente por cédula, valida la cobertura por plan, elige especialidad y horario, y agenda la cita sin pendientes.',
      },
    ],
  },
];
