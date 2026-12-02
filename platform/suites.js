/**
 * Registro de suites del panel QA.
 * Cada suite mapea a un archivo .spec.ts dentro de /tests.
 * Para agregar una suite nueva: crea su .spec.ts y añade una entrada aquí.
 *
 * `category` agrupa las suites en el panel (jerarquía por módulo). El panel
 * respeta el ORDEN de este archivo tanto para las categorías (primera aparición)
 * como para las suites dentro de cada una. Categorías actuales:
 *   - "Acceso"          → login del panel SIGNO (admin).
 *   - "Especialistas"   → módulo de Especialistas de SIGNO.
 *   - "Atenciones"      → módulo de Atenciones (cola) de SIGNO.
 *   - "App del paciente" → app del paciente (app.staging.nueveonce.com).
 */
const CAT = {
  ACCESO: 'Acceso',
  ESPECIALISTAS: 'Especialistas',
  ATENCIONES: 'Atenciones',
  PACIENTE: 'App del paciente',
};

module.exports = [
  {
    id: 'login',
    name: 'Login',
    category: CAT.ACCESO,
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
    category: CAT.ESPECIALISTAS,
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
  {
    id: 'citas-listado',
    name: 'Citas (listado)',
    category: CAT.ESPECIALISTAS,
    spec: 'tests/citas-listado.spec.ts',
    description: 'Listado y filtros de citas del módulo de Especialistas (staging).',
    tags: ['citas', 'especialistas', 'smoke'],
    cases: [
      {
        name: 'Ver y filtrar el listado de citas',
        description:
          'Abre el listado de citas, filtra por documento del paciente y verifica que la cita del paciente aparece.',
      },
    ],
  },
  {
    id: 'calendario',
    name: 'Calendario',
    category: CAT.ESPECIALISTAS,
    spec: 'tests/calendario.spec.ts',
    description: 'Calendario de citas del módulo de Especialistas (staging).',
    tags: ['calendario', 'especialistas', 'smoke'],
    cases: [
      {
        name: 'Ver el calendario de citas',
        description:
          'Abre el Calendario de Citas, verifica la grilla semanal y el control de navegación (Hoy).',
      },
    ],
  },
  {
    id: 'esquema-dia',
    name: 'Esquema del día',
    category: CAT.ESPECIALISTAS,
    spec: 'tests/esquema-dia.spec.ts',
    description: 'Esquema del día del módulo de Especialistas (staging).',
    tags: ['esquema-dia', 'especialistas', 'smoke'],
    cases: [
      {
        name: 'Ver el esquema del día',
        description:
          'Abre el Esquema del Día y verifica que cargan los bloques de horario y sus contadores.',
      },
    ],
  },
  {
    id: 'agenda-semanal',
    name: 'Agenda semanal',
    category: CAT.ESPECIALISTAS,
    spec: 'tests/agenda-semanal.spec.ts',
    description: 'Agenda semanal (tablero por doctor) del módulo de Especialistas (staging).',
    tags: ['agenda', 'especialistas', 'smoke'],
    cases: [
      {
        name: 'Ver la agenda semanal',
        description:
          'Abre la Agenda semanal y verifica que el tablero de la semana carga con los cupos libres.',
      },
    ],
  },
  {
    id: 'registrar-en-sede',
    name: 'Registrar en sede',
    category: CAT.ESPECIALISTAS,
    spec: 'tests/registrar-en-sede.spec.ts',
    description: 'Registro de consulta en sede (walk-in) del módulo de Especialistas (staging).',
    tags: ['sede', 'especialistas', 'smoke'],
    cases: [
      {
        name: 'Abrir el formulario y seleccionar paciente',
        description:
          'Abre el formulario de registro en sede, valida sus campos requeridos y selecciona al paciente por nombre (no envía).',
      },
    ],
  },
  {
    id: 'especialidades',
    name: 'Especialidades',
    category: CAT.ESPECIALISTAS,
    spec: 'tests/especialidades.spec.ts',
    description: 'Catálogo de Especialidades Médicas del módulo de Especialistas (staging).',
    tags: ['catalogo', 'especialistas', 'smoke'],
    cases: [
      {
        name: 'Ver y buscar especialidades',
        description: 'Abre el catálogo de Especialidades Médicas y filtra por el buscador.',
      },
    ],
  },
  {
    id: 'doctores',
    name: 'Doctores',
    category: CAT.ESPECIALISTAS,
    spec: 'tests/doctores.spec.ts',
    description: 'Catálogo de Doctores del módulo de Especialistas (staging).',
    tags: ['catalogo', 'especialistas', 'smoke'],
    cases: [
      {
        name: 'Ver y buscar doctores',
        description: 'Abre el catálogo de Doctores y filtra por el buscador.',
      },
    ],
  },
  {
    id: 'sedes',
    name: 'Sedes',
    category: CAT.ESPECIALISTAS,
    spec: 'tests/sedes.spec.ts',
    description: 'Catálogo de Sedes de Atención del módulo de Especialistas (staging).',
    tags: ['catalogo', 'especialistas', 'smoke'],
    cases: [
      {
        name: 'Ver y buscar sedes',
        description: 'Abre el catálogo de Sedes de Atención y filtra por el buscador.',
      },
    ],
  },
  {
    id: 'atenciones-contacto-direccion',
    name: 'Contacto + dirección',
    category: CAT.ATENCIONES,
    spec: 'tests/atenciones-contacto-direccion.spec.ts',
    description:
      'Nueva atención (AUTOPRUEBAS QA, Grupo Nueve Once): agrega contacto, diligencia la dirección de servicio y la guarda. No crea la atención.',
    tags: ['atenciones', 'contacto', 'direccion', 'smoke'],
    cases: [
      {
        name: 'Agrega contacto, diligencia la dirección de servicio y guarda',
        description:
          'En "Nueva atención" identifica al paciente, elige cobertura, agrega un contacto y guarda una dirección de servicio (combos Estado→Ciudad→Municipio). No pulsa "Crear atención".',
      },
    ],
  },
  {
    id: 'atenciones-crear-atencion',
    name: 'Crear atención',
    category: CAT.ATENCIONES,
    spec: 'tests/atenciones-crear-atencion.spec.ts',
    description:
      'Crea una atención médica (AUTOPRUEBAS QA, Grupo Nueve Once) y verifica que aparece en la cola.',
    tags: ['atenciones', 'crear', 'cola', 'smoke'],
    cases: [
      {
        name: 'Crea una atención médica y la ve en la cola',
        description:
          'Abre "Nueva atención", identifica al paciente, elige cobertura válida, crea la atención y la verifica en la cola al buscar por documento.',
      },
    ],
  },
  {
    id: 'atenciones-crear-triaje',
    name: 'Crear atención + triaje',
    category: CAT.ATENCIONES,
    spec: 'tests/atenciones-crear-triaje.spec.ts',
    description:
      'Crea una atención médica (AUTOPRUEBAS QA, Grupo Nueve Once) y completa el triaje en el detalle: diagnóstico, prioridad y tipo de servicio, hasta finalizar (inicia el servicio).',
    tags: ['atenciones', 'crear', 'triaje', 'smoke'],
    cases: [
      {
        name: 'Crea una atención médica y completa el triaje',
        description:
          'Crea la atención, SIGNO abre el detalle (#/attentions/<id>), inicia el triaje, diligencia diagnóstico (N01 — Cefalea), prioridad (P3) y tipo de servicio (TLM — Telemedicina), guarda y finaliza (toast "Servicio iniciado").',
      },
    ],
  },
  {
    id: 'login-nueve-once',
    name: 'Login Nueve Once correo',
    category: CAT.PACIENTE,
    spec: 'tests/login-nueve-once.spec.ts',
    description:
      'Login passwordless por correo (enlace mágico) en la app del paciente: envía el enlace, lo abre en Gmail (sesión guardada) y da clic en "Ingresar al portal". Se omite si falta la sesión de Gmail (scripts/login-gmail.js).',
    tags: ['auth', 'login', 'paciente', 'smoke'],
    cases: [
      {
        name: 'Envía el enlace, lo abre en Gmail y clic "Ingresar al portal" → dashboard',
        description:
          'Identifícate por documento, pide el enlace por correo (Turnstile), abre Gmail con sesión guardada, entra al correo nuevo de Nueve Once y da clic en "Ingresar al portal"; valida que aterriza en el dashboard con sesión activa.',
      },
    ],
  },
  {
    id: 'sesion-paciente',
    name: 'Sesión del paciente',
    category: CAT.PACIENTE,
    spec: 'tests/sesion-paciente.spec.ts',
    description:
      'Reutiliza la sesión guardada (perfil persistente) y verifica que entra directo al dashboard, sin login por correo.',
    tags: ['auth', 'paciente', 'sesion', 'smoke'],
    cases: [
      {
        name: 'Entra ya logueada y ve el dashboard',
        description:
          'Abre la app del paciente con el perfil persistente ya autenticado y valida que aterriza en el dashboard ("Hola, ..."), no en /login.',
      },
    ],
  },
];
