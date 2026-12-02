# Automatización QA · Nueve Once

Pruebas **E2E** (Playwright + TypeScript) para **Nueve Once**, con un **panel web** local para
listarlas y ejecutarlas. Cubre dos frentes sobre el entorno **staging**:

- **SIGNO** (admin) — `signo.staging.nueveonce.com`: Especialistas (citas, catálogos),
  Atenciones (cola, creación, triaje) y acceso.
- **App del paciente** — `app.staging.nueveonce.com`: login por enlace mágico y sesión.

El panel da ejecución en vivo con consola en tiempo real, modo visible (headed) o headless,
**reporte Allure** automático tras cada corrida, apertura del `.spec.ts` en VS Code, filtro de
suites y ejecución de casos individuales.

| | |
|---|---|
| **Stack** | Playwright + TypeScript (Node 22), panel en Express |
| **Panel** | `npm run platform` → **http://localhost:3100** |
| **Reporte** | Allure (tras cada corrida) → **http://localhost:3100/report** (requiere Java) |
| **Suites** | 15, agrupadas por módulo (ver [abajo](#suites)) |
| **Entorno** | staging (nunca producción). Secretos solo en `.env` |

> ⚠️ **staging bloquea navegadores headless** (responde "Access Restricted" a headless y a
> clientes de datacenter). Un **navegador real/visible sí pasa**, así que las pruebas se corren
> en **modo visible** (`HEADLESS=false` o el botón **Ejecutar visible**). La solución limpia
> (pendiente de infra) es **permitir el runner de QA** en staging (allowlist por IP, cabecera
> propia o service token de Cloudflare Access); con eso headless y CI funcionarían.

## Quick start

```bash
npm install
npm run install:browsers      # descarga Chromium para Playwright
cp .env.example .env           # Windows: copy .env.example .env  (luego pon la clave)
npm run platform               # panel en http://localhost:3100
```

Requisitos: **Node 22** (hay `.nvmrc`), **npm**, **Java 8+** en el PATH (para Allure) y, opcional,
**VS Code** con el comando `code` (para el botón VS Code del panel). Paso a paso completo en
[`docs/onboarding.md`](docs/onboarding.md).

`.env` mínimo:

```env
BASE_URL=https://signo.staging.nueveonce.com
QA_USERNAME=automatizacionqa@yopmail.com
QA_PASSWORD=********
PLATFORM_PORT=3100
HEADLESS=false
SLOW_MO=3000
```

> `.env` está en `.gitignore`: la clave **nunca** se sube. `SLOW_MO` es el retardo (ms) entre
> acciones en modo visible; súbelo para verlo más lento o ponlo en `0` para velocidad normal.

## Uso

### Panel web

```bash
npm run platform      # http://localhost:3100   (puerto configurable en PLATFORM_PORT)
```

Desde el panel: **Ejecutar** (headless), **Ejecutar visible**, **Correr** un caso puntual,
**Ver reporte** (Allure), abrir el `.spec.ts` en **VS Code** y seguir la salida en vivo.
(3001/3002 están reservados para otra plataforma; por eso este usa 3100.)

### Línea de comandos

```bash
npm run test:headed      # todas las suites con navegador visible (lo normal en staging)
npm test                 # todas en headless (en staging fallará por el anti-bot)
npm run test:login       # solo la suite de Login
npm run report           # genera y abre el reporte Allure
npm run typecheck        # verifica tipos de TypeScript
```

### Reporte Allure

El reporter escribe resultados en `allure-results/` en cada corrida; el HTML se genera en
`allure-report/` y se sirve en **http://localhost:3100/report**. El *Trend* se conserva entre
corridas reusando el historial anterior. **Requiere Java** en el PATH.

> Operación detallada (modo visible, sesiones del paciente, troubleshooting) en el
> [runbook](docs/operations/runbook.md). Y 👉 **ojo:** correr las suites de Citas/Atenciones
> **crea datos reales** en staging — ver el runbook.

## Suites

15 suites agrupadas por módulo (el registro vive en [`platform/suites.js`](platform/suites.js)):

### Acceso
| Suite | Archivo | Caso |
|---|---|---|
| **Login** | `tests/login.spec.ts` | Ingresar usuario y clave |

### Especialistas (SIGNO)
| Suite | Archivo | Caso |
|---|---|---|
| **Citas – Especialistas** | `tests/citas-especialistas.spec.ts` | Agendar cita a paciente afiliado |
| **Citas (listado)** | `tests/citas-listado.spec.ts` | Ver y filtrar el listado de citas |
| **Calendario** | `tests/calendario.spec.ts` | Ver el calendario de citas |
| **Esquema del día** | `tests/esquema-dia.spec.ts` | Ver el esquema del día |
| **Agenda semanal** | `tests/agenda-semanal.spec.ts` | Ver la agenda semanal |
| **Registrar en sede** | `tests/registrar-en-sede.spec.ts` | Abrir el formulario y seleccionar paciente |
| **Especialidades** | `tests/especialidades.spec.ts` | Ver y buscar especialidades |
| **Doctores** | `tests/doctores.spec.ts` | Ver y buscar doctores |
| **Sedes** | `tests/sedes.spec.ts` | Ver y buscar sedes |

### Atenciones (SIGNO)
| Suite | Archivo | Caso |
|---|---|---|
| **Contacto + dirección** | `tests/atenciones-contacto-direccion.spec.ts` | Agrega contacto, diligencia la dirección y guarda |
| **Crear atención** | `tests/atenciones-crear-atencion.spec.ts` | Crea una atención médica y la ve en la cola |
| **Crear atención + triaje** | `tests/atenciones-crear-triaje.spec.ts` | Crea una atención médica y completa el triaje |

### App del paciente
| Suite | Archivo | Caso |
|---|---|---|
| **Login Nueve Once correo** | `tests/login-nueve-once.spec.ts` | Enlace mágico por correo → dashboard |
| **Sesión del paciente** | `tests/sesion-paciente.spec.ts` | Entra ya logueada y ve el dashboard |

### Agregar una suite nueva

1. Crea `tests/<nombre>.spec.ts` (reusa los *page objects* de `tests/support/pages/`).
2. Regístrala en [`platform/suites.js`](platform/suites.js) (`id`, `name`, `category`, `spec`, `cases`).
3. Reinicia el panel (`npm run platform`) y refresca.

## Estructura

```
nueveonce-qa-automation/
├─ tests/
│  ├─ *.spec.ts                  # una suite por archivo
│  └─ support/
│     ├─ env.ts                  # lee .env
│     ├─ *.data.ts               # datos de prueba
│     └─ pages/                  # Page Objects (toda la localización vive aquí)
├─ platform/
│  ├─ server.js                  # panel (Express, puerto 3100)
│  ├─ suites.js                  # registro de suites (agrupadas por categoría)
│  └─ public/                    # UI del panel (index.html, styles.css, app.js)
├─ scripts/                      # sesiones de login a mano, sync-push, utilidades
├─ docs/                         # documentación (ver abajo)
├─ .github/workflows/            # ci.yml (typecheck) · e2e.yml (E2E a demanda)
├─ playwright.config.ts          # ejecución serial; staging en modo visible
├─ Makefile · .nvmrc · .env.example
└─ README.md
```

## Documentación

| Tema | Dónde |
|---|---|
| Puesta a punto (cero a correr) | [`docs/onboarding.md`](docs/onboarding.md) |
| Cómo está armado (panel, Playwright, SPA) | [`docs/architecture/overview.md`](docs/architecture/overview.md) |
| Operación día a día + troubleshooting | [`docs/operations/runbook.md`](docs/operations/runbook.md) |
| Seguridad (secretos, CAPTCHA, datos) | [`docs/security.md`](docs/security.md) |
| Turnstile en staging (E2E) | [`docs/turnstile-e2e-staging.md`](docs/turnstile-e2e-staging.md) |
| Trabajar con Claude Code | [`.claude/README.md`](.claude/README.md) |

## Sincronización a dos repositorios

El repo vive en dos lugares de GitHub:

- `origin` → **jhonny100379-art/nueveonce-qa-automation**
- `gno` → **Grupo-Nuevo-Once/nueveonce-automatizacion-qa** (organización)

Para empujar la rama actual a **los dos** de una:

```bash
npm run sync        # = node scripts/sync-push.js   (también: make sync)
```

Son cuentas distintas, así que cada remoto se empuja con su propia credencial. `npm run sync`
empuja a `origin` con la cuenta activa del `gh` CLI y a `gno` con la cuenta **jcaballero-netizen**
(miembro de la organización):

- si existe la variable `GH_TOKEN` (token de jcaballero-netizen), la usa (temporal, no se
  guarda), **o**
- si no, hace `gh auth switch` a `jcaballero-netizen` — para eso esa cuenta debe estar
  autenticada una vez: `gh auth login` como jcaballero-netizen.

> La sincronía es **unidireccional desde tu máquina** (push a ambos). `fetch`/`pull` sigue de
> `origin`; no edites por la web en el repo de la org o divergirá. **PRs y Actions son por repo.**

## Seguridad

Secretos **solo en `.env`** (ignorado por git); perfiles de sesión (`tests/.auth/`) tampoco se
suben. **No** se resuelven CAPTCHAs/Turnstile desde los tests. Todo apunta a **staging**.
Detalle en [`docs/security.md`](docs/security.md).
