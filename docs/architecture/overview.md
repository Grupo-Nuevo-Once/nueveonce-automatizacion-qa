# Arquitectura — cómo está armado

Dos piezas que comparten el mismo repo: las **pruebas** (Playwright) y el **panel** (web
local que las lista y ejecuta).

## Panel web (`platform/`)

Servidor **Express** (`platform/server.js`) que sirve una UI estática (`platform/public/`) y
expone una API para correr las suites:

- `GET /api/suites` — lista las suites desde `platform/suites.js` (agrupadas por `category`).
- `GET /api/meta` — metadatos (URLs objetivo, puerto).
- `POST /api/run` · `POST /api/run-all` — ejecuta una suite / un caso / todo, con salida en
  vivo por streaming a la consola del panel.
- Guarda la última corrida por suite en `platform/runs/` (ignorado por git).

El panel corre en **http://localhost:3100** (configurable con `PLATFORM_PORT`; 3001/3002
están reservados para otra plataforma). Tras cada corrida genera el **reporte Allure** y lo
sirve en `/report`.

`platform/suites.js` es el **registro**: cada entrada mapea a un `.spec.ts` y describe
`id`, `name`, `category`, `spec`, `tags` y `cases`. El panel cachea este archivo con
`require`, así que **cambios en `suites.js` exigen reiniciar el panel**.

## Pruebas (`tests/`)

Playwright + TypeScript. Convenciones:

- **Un spec por suite** en `tests/*.spec.ts`.
- **Page Objects** en `tests/support/pages/` — toda la localización de elementos vive ahí.
  Si el UI cambia, se ajusta el page object, no cada spec.
- **Datos y entorno** en `tests/support/` (`env.ts` lee `.env`; `*.data.ts` datos de prueba).
- Config en [`playwright.config.ts`](../../playwright.config.ts): ejecución **serial**
  (`fullyParallel: false`, `workers: 1`) y orden alfabético, para que las suites que **crean**
  datos corran antes que las que **leen** (p. ej. agendar cita → ver listado).

### SIGNO es una SPA con enrutamiento por hash

Las rutas son `#/...` (`#/attentions`, `#/attentions/new`, `#/appointments`, etc.). Dos
detalles que marcan los selectores:

- 🔴 **Las filas de datos se renderizan como `<button>`**, no como `role="row"`
  (`getByRole('row')` solo ve el encabezado). Se valida por **celda**
  (`getByRole('cell', ...)`) y se abre el detalle por el botón de la fila.
- Varios desplegables (prioridad, tipo de servicio, diagnóstico) abren un **diálogo** y sus
  opciones son **botones** dentro de él, no `option`/`menuitem`.

### staging: visible, no headless

`signo.staging.nueveonce.com` tiene un filtro anti-bot que responde **"Access Restricted"** a
navegadores headless y de datacenter. Un **navegador real/visible sí pasa**, así que las
corridas van en modo visible (`HEADLESS=false`). La solución limpia (pendiente de infra) es
**permitir explícitamente el runner de QA** (allowlist por IP, cabecera/token propia o service
token de Cloudflare Access); con eso headless y CI funcionarían.

Al cargar, SIGNO pide el permiso de Chrome **"Acceso a la red local"**; la config lo concede
de antemano (`use.permissions: ['local-network-access']`) para que cada corrida entre sola.

## App del paciente

La suite "Login Nueve Once correo" valida el **login passwordless por correo** de
`app.staging.nueveonce.com` (documento → **Turnstile de Cloudflare** → enlace mágico → lectura
del correo → dashboard). El reto y la lectura del correo tienen su propio tratamiento
(ver [runbook](../operations/runbook.md#app-del-paciente) y
[turnstile](../turnstile-e2e-staging.md)). Esta suite usa un timeout propio
(`test.setTimeout(180_000)`), mayor que el de las suites de SIGNO.
