# QA Agent Platform · Nueve Once (SIGNO)

Plataforma local de automatización de pruebas **E2E** para **SIGNO** (entorno
`staging` de Nueve Once). Trae un **panel web** para listar y ejecutar las suites, y
las pruebas escritas en **Playwright + TypeScript**.

Es una versión mejorada de un panel de QA: ejecución en vivo con consola en tiempo real,
ejecución visible (headed) o headless, **reporte Allure** (generado automáticamente tras
cada corrida), apertura directa del `.spec.ts` en VS Code, filtro de suites y ejecución de
casos individuales.

---

## Requisitos

- Node.js 18+ (probado con Node 22)
- npm
- **Java 8+** en el PATH (lo usa la CLI de Allure para generar el reporte)
- (Opcional) VS Code con el comando `code` en el PATH, para el botón **VS Code**

> ⚠️ **staging bloquea navegadores headless.** `signo.staging.nueveonce.com` tiene un
> filtro anti-bot que responde **"Access Restricted"** a los navegadores headless (y a
> clientes de datacenter). Un **navegador real/visible sí pasa**, así que las pruebas se
> corren en **modo visible** (`HEADLESS=false`, o el botón **Ejecutar visible**).
>
> La solución limpia y definitiva no es disfrazar el navegador, sino que el equipo de
> infraestructura **permita explícitamente el runner de QA** en staging (allowlist por
> IP, por una cabecera/token propia, o un service token de Cloudflare Access). Con eso,
> las corridas headless y el CI funcionarían sin modo visible.

## Instalación

```bash
npm install
npm run install:browsers   # descarga Chromium para Playwright
cp .env.example .env        # en Windows: copy .env.example .env
```

Edita `.env` y pon la **clave** del usuario de automatización:

```env
BASE_URL=https://signo.staging.nueveonce.com
QA_USERNAME=automatizacionqa@yopmail.com
QA_PASSWORD=********
PLATFORM_PORT=3100
HEADLESS=false
SLOW_MO=3000
```

> `.env` está en `.gitignore`: la clave **nunca** se sube al repositorio.
>
> `SLOW_MO` es el retardo en milisegundos entre cada acción en modo visible, para seguir
> la ejecución con calma. Súbelo (p. ej. `4000`) para verlo aún más lento o ponlo en `0`
> para velocidad normal.

## Uso

### Panel web

```bash
npm run platform
```

Abre **http://localhost:3100**. (Los puertos 3001 y 3002 están reservados para otra
plataforma; por eso este usa **3100**, configurable en `PLATFORM_PORT`.)

Desde el panel puedes:

- **Ejecutar** una suite en headless.
- **Ejecutar visible** para ver el navegador.
- **Correr** un caso de prueba puntual.
- **Ver reporte** (reporte **Allure**, se genera solo tras cada corrida).
- Abrir el `.spec.ts` en **VS Code**.
- Seguir la salida en vivo en la consola inferior.

### Línea de comandos

```bash
npm test                 # todas las suites (headless)
npm run test:headed      # con navegador visible
npm run test:login       # solo la suite de Login
npm run report           # genera y abre el reporte Allure
npm run allure:generate  # solo genera allure-report/ desde allure-results/
```

### Reporte Allure

El reporter `allure-playwright` escribe los resultados en `allure-results/` en cada corrida.
El panel genera el reporte HTML en `allure-report/` (con `allure generate`) y lo sirve en
**http://localhost:3100/report**. El Trend se conserva entre corridas reutilizando el
historial del reporte anterior. Requiere **Java** en el PATH.

## Estructura

```
nueveonce-qa-automation/
├─ tests/
│  ├─ login.spec.ts              # Suite: Login
│  └─ support/
│     ├─ env.ts                  # lee .env (BASE_URL, credenciales)
│     └─ pages/login.page.ts     # Page Object del login (selectores resilientes)
├─ platform/
│  ├─ server.js                  # servidor Express del panel (puerto 3100)
│  ├─ suites.js                  # registro de suites
│  └─ public/                    # UI (index.html, styles.css, app.js)
├─ playwright.config.ts
├─ .env.example
└─ README.md
```

## Suites

| Suite | Archivo | Casos |
|---|---|---|
| **Login** | `tests/login.spec.ts` | Ingresar usuario y clave |
| **Citas - Especialistas** | `tests/citas-especialistas.spec.ts` | Agendar cita a paciente afiliado |
| **Citas (listado)** | `tests/citas-listado.spec.ts` | Ver y filtrar el listado de citas |
| **Calendario** | `tests/calendario.spec.ts` | Ver el calendario de citas |
| **Esquema del día** | `tests/esquema-dia.spec.ts` | Ver el esquema del día |
| **Agenda semanal** | `tests/agenda-semanal.spec.ts` | Ver la agenda semanal |
| **Registrar en sede** | `tests/registrar-en-sede.spec.ts` | Abrir el formulario y seleccionar paciente |
| **Especialidades** | `tests/especialidades.spec.ts` | Ver y buscar especialidades |
| **Doctores** | `tests/doctores.spec.ts` | Ver y buscar doctores |
| **Sedes** | `tests/sedes.spec.ts` | Ver y buscar sedes |
| **Login Nueve Once correo** | `tests/login-nueve-once.spec.ts` | Ingresar por correo (enlace mágico) y llegar al dashboard |

### Agregar una suite nueva

1. Crea `tests/<nombre>.spec.ts`.
2. Registra la suite en `platform/suites.js` (`id`, `name`, `spec`, `cases`).
3. Recarga el panel con **↻ Actualizar**.

## Acceso a la red local (Local Network Access)

Al cargar, SIGNO solicita el permiso de Chrome **"Acceso a la red local"**. Si no se
concede, Chrome muestra un diálogo (Permitir/Bloquear) y la automatización se queda
esperando. La config lo concede de antemano
(`use.permissions: ['local-network-access']` en `playwright.config.ts`) —equivale a pulsar
**Permitir**— para que cada corrida entre sola, sin diálogos.

## Suite "Login Nueve Once correo" y el Turnstile de Cloudflare

Esta suite es distinta a las de SIGNO: valida el **login passwordless por correo** de la
**app del paciente** (`app.staging.nueveonce.com`). El flujo es: documento → canal correo →
**Turnstile de Cloudflare** → se envía un **enlace mágico** al buzón **yopmail** → se abre el
enlace → dashboard. Sus variables van en `.env` (`APP_STAGING_BASE_URL`, `PATIENT_QA_*`,
`YOPMAIL_INBOX`).

> 🔴 **El Turnstile bloquea la ejecución automática.** En staging el reto es **interactivo**
> (checkbox *"Verifique que es un ser humano"*), no el modo *managed* que pasa solo.
> Cloudflare detecta el navegador automatizado (vía CDP) y no emite el token, **ni siquiera
> con Chrome real** (`channel: 'chrome'`). Resolver o saltar un CAPTCHA desde la automatización
> **no es una opción** (es evadir un control anti-bot).
>
> **La solución correcta es de staging, no del test:** que el equipo configure en staging un
> **sitekey de prueba de Turnstile** (claves *dummy* oficiales de Cloudflare que siempre emiten
> token), detrás de una variable de entorno para que **solo staging** las use. Con eso la suite
> pasa sola en headless y en CI, sin cambios en el test. Detalle y valores exactos del pedido en
> [`docs/turnstile-e2e-staging.md`](docs/turnstile-e2e-staging.md).
>
> Alternativas equivalentes: bypass por cabecera/IP allowlisteada en el backend, o un endpoint
> de prueba (solo-staging) que entregue el enlace mágico sin el gate.

**Correrla en local marcando el checkbox a mano** (no sirve para CI, pero valida el resto del
flujo): amplía la espera del Turnstile para darte tiempo y córrela visible.

```bash
# Windows PowerShell:  $env:TURNSTILE_WAIT_MS=120000
TURNSTILE_WAIT_MS=120000 npx playwright test tests/login-nueve-once.spec.ts --headed --workers=1
```

`TURNSTILE_WAIT_MS` solo amplía la espera (default 30 s); **no** resuelve el reto: lo marca la
persona. Cuando staging tenga el sitekey de prueba, esta variable deja de hacer falta.

## Notas sobre selectores

SIGNO es una SPA con enrutamiento por hash (`#/`). El Page Object de login usa selectores
resilientes (email/username, `formControlName`, placeholder, `type=password`,
`button[type=submit]`). Si el formulario real difiere, ajusta **solo**
`tests/support/pages/login.page.ts`.

La verificación de login exitoso usa señales reales del Dashboard de SIGNO: el encabezado
**“Dashboard”** y el botón **“Cerrar sesión”**.
