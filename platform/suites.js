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
];
