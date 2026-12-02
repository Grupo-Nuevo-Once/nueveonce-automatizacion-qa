# Trabajar con Claude Code en este repo

Índice rápido del flujo de Claude Code para la Automatización QA de Nueve Once.

## Qué es este proyecto

Pruebas E2E (Playwright + TypeScript) de **SIGNO** (admin, `signo.staging.nueveonce.com`)
y de la **app del paciente** (`app.staging.nueveonce.com`), más un **panel web** local para
listarlas y ejecutarlas. Ver el [`README.md`](../README.md) para el detalle de uso.

## Reglas para cambios (guíate por esto)

- **Credenciales solo en `.env`** (ignorado por git). Nunca subir claves, tokens ni perfiles
  de sesión (`tests/.auth/`). Ver [`docs/security.md`](../docs/security.md).
- **No resolver ni saltar CAPTCHA/Turnstile.** En staging se usa un *sitekey* de prueba; el
  reto no se automatiza. Detalle en [`docs/turnstile-e2e-staging.md`](../docs/turnstile-e2e-staging.md).
- **Un selector resiliente por página.** La lógica de localización vive en los *page objects*
  de `tests/support/pages/`. Si el UI cambia, se ajusta ahí, no en cada spec.
- **Validar contra la app en vivo** antes de confiar en selectores de borradores. Los
  volcados del árbol de accesibilidad (ARIA snapshot de Playwright) son la fuente más fiable.
- **Ojo con los datos reales:** correr las suites de Citas/Atenciones **crea datos** en
  staging (citas, atenciones, servicios iniciados). Ver el runbook.

## Cómo agregar una suite

1. Crea `tests/<nombre>.spec.ts` (reusa los *page objects* de `tests/support/pages/`).
2. Regístrala en [`platform/suites.js`](../platform/suites.js) (`id`, `name`, `category`,
   `spec`, `cases`).
3. Reinicia el panel (`npm run platform`) y refresca.

## Mapa del repo

- Código y uso → [`README.md`](../README.md)
- Puesta a punto → [`docs/onboarding.md`](../docs/onboarding.md)
- Cómo está armado → [`docs/architecture/overview.md`](../docs/architecture/overview.md)
- Operación día a día → [`docs/operations/runbook.md`](../docs/operations/runbook.md)
- Seguridad → [`docs/security.md`](../docs/security.md)
