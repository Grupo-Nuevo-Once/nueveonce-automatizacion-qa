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
| **Sesión del paciente** | `tests/sesion-paciente.spec.ts` | Reusar la sesión guardada y entrar directo al dashboard |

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

## Suite "Login Nueve Once correo" (app del paciente, enlace mágico)

Esta suite es distinta a las de SIGNO: valida el **login passwordless por correo** de la
**app del paciente** (`app.staging.nueveonce.com`). El flujo es: documento → canal correo →
**Turnstile de Cloudflare** → se envía un **enlace mágico** al correo registrado → se lee el
enlace **por API** → se abre → dashboard. Variables en `.env`: `APP_STAGING_BASE_URL`,
`PATIENT_QA_DOC_TYPE`, `PATIENT_QA_DOC_NUMBER`, `PATIENT_QA_EMAIL`, `MAIL_API_PROVIDER`,
`MAIL_API_KEY`.

### 1) Turnstile de la app — resuelto en staging

En staging el reto es **interactivo** y Cloudflare no emite token a un navegador automatizado;
resolver o saltar un CAPTCHA desde el test **no es opción**. La solución fue de staging: servir
un **sitekey de prueba de Turnstile** (claves *dummy* oficiales que siempre emiten token),
detrás de variable para que **solo staging** las use. Con eso la app resuelve el Turnstile sola
y envía el enlace, sin cambios en el test. Detalle del pedido en
[`docs/turnstile-e2e-staging.md`](docs/turnstile-e2e-staging.md).

> Para correr en local marcando el checkbox a mano (valida el resto del flujo), amplía la
> espera con `TURNSTILE_WAIT_MS` (PowerShell: `$env:TURNSTILE_WAIT_MS=120000`). Solo amplía la
> espera (default 30 s); el reto lo marca la persona. Con el sitekey de prueba ya no hace falta.

### 2) Lectura del correo — por API, no por Yopmail

> 🔴 **Yopmail dejó de servir para automatización:** ahora pone su propio reto interactivo de
> Cloudflare frente a la bandeja, que bloquea la lectura automática del correo.

Por eso el enlace mágico se lee **sin navegador**, eligiendo proveedor con `MAIL_API_PROVIDER`:

- **`mailsac`** (default): API REST de [Mailsac](https://mailsac.com) (plan gratis). Solo pide
  `MAIL_API_KEY`. Determinista, sin filtro de spam. Implementación en
  `tests/support/mail/mailbox-api.ts`.
- **`gmail`**: una cuenta de Gmail por **IMAP**. Pide **2FA activo**, **IMAP habilitado** y un
  **App Password** de 16 caracteres (no la contraseña normal) en `GMAIL_APP_PASSWORD`. Es un
  correo real, pero puede filtrar spam. Implementación en `tests/support/mail/gmail-imap.ts`.

El selector por proveedor está en `tests/support/mail/read-magic-link.ts`. El viejo
`tests/support/mail/yopmail.ts` queda como referencia histórica; la suite ya no lo usa.

> ⚠️ **Prerrequisito de datos (staging):** el enlace llega al correo **registrado para la
> cédula** de la cuenta QA. Para leerlo por API, esa cuenta debe tener registrado un correo del
> proveedor (p.ej. `automatizacionqa1@mailsac.com`), **no** el de Yopmail. Es un cambio de datos
> en staging, no en el test. Pon ese mismo correo en `PATIENT_QA_EMAIL` y tu API key de Mailsac
> en `MAIL_API_KEY` (solo en `.env` local, nunca en git).

> 🟡 **Se omite por defecto.** Para no romper "Ejecutar todo" mientras no haya buzón, la suite
> se **salta (skip)** salvo que pongas `RUN_LOGIN_EMAIL=1`. Cuando tengas el buzón listo
> (`MAIL_API_KEY` de Mailsac o `GMAIL_APP_PASSWORD`), actívala con esa variable.

```bash
# Requiere buzón configurado en .env. RUN_LOGIN_EMAIL=1 la habilita (si no, se omite).
# PowerShell:  $env:RUN_LOGIN_EMAIL=1
RUN_LOGIN_EMAIL=1 npx playwright test tests/login-nueve-once.spec.ts --headed --workers=1
```

Esta suite tiene su propio `test.setTimeout(180_000)` (el flujo de enlace mágico no cabe en el
timeout global de 60 s de las suites de SIGNO).

## Sesión guardada (perfil persistente) — suite "Sesión del paciente"

Alternativa para **no repetir el login por correo en cada corrida**: iniciar sesión **una vez a
mano** y reutilizar esa sesión. La suite `tests/sesion-paciente.spec.ts` entra ya logueada y
valida el dashboard, sin tocar correo ni Turnstile.

1. **Crea/renueva la sesión (una vez):**
   ```bash
   node scripts/login-persistente.js
   ```
   Abre un **Chrome real** con perfil persistente. Completa el login del paciente (documento →
   correo → Turnstile) y pega el enlace mágico (lo lees en tu Gmail) hasta ver el dashboard.
   **Cierra la ventana**: la sesión queda en `tests/.auth/patient-profile` (ignorado por git).

2. **Corre la suite** (reutiliza el perfil, entra logueada):
   ```bash
   npx playwright test tests/sesion-paciente.spec.ts
   ```

Detalles importantes:

- 🔴 **Siempre Chrome real** (`channel: 'chrome'`). El perfil se crea con Chrome; abrirlo con el
  Chromium de Playwright dispara la **protección de downgrade** de Chrome y **resetea el perfil**
  (se pierde la sesión). Por eso ni los scripts ni el fixture
  (`tests/support/fixtures/sesion-paciente.ts`) tienen fallback a Chromium.
- La sesión de Supabase **caduca**; cuando la suite empiece a caer en `/login`, vuelve a correr
  `login-persistente.js`. Puedes revisar el estado con `node scripts/verificar-sesion.js`.
- **No reemplaza** la prueba de login real (`login-nueve-once.spec.ts`): esa valida el flujo
  completo de enlace mágico; "Sesión del paciente" solo valida que, ya logueada, el app abre bien.

## Notas sobre selectores

SIGNO es una SPA con enrutamiento por hash (`#/`). El Page Object de login usa selectores
resilientes (email/username, `formControlName`, placeholder, `type=password`,
`button[type=submit]`). Si el formulario real difiere, ajusta **solo**
`tests/support/pages/login.page.ts`.

La verificación de login exitoso usa señales reales del Dashboard de SIGNO: el encabezado
**“Dashboard”** y el botón **“Cerrar sesión”**.
