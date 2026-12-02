# Seguridad

Prácticas mínimas de este repo. Son simples a propósito: el objetivo es no filtrar
credenciales ni datos sensibles.

## Secretos y credenciales

- **Todo secreto vive solo en `.env`**, que está en `.gitignore` y **nunca** se sube
  (`BASE_URL`, `QA_USERNAME`, `QA_PASSWORD`, `MAIL_API_KEY`, etc.).
- **Perfiles y sesiones** de login (`tests/.auth/`) tampoco se suben: contienen tokens de
  sesión. Están ignorados por git.
- En CI, las credenciales van por **GitHub Actions secrets** (`QA_USERNAME`, `QA_PASSWORD`,
  `BASE_URL`), no en el código.
- Nunca pegar claves, tokens ni cookies en specs, en `platform/` ni en commits. Si un token se
  usó para configurar algo (p. ej. sincronizar repos), **revócalo** después.

## CAPTCHA / Turnstile

- **No se resuelven ni se saltan** CAPTCHAs ni el Turnstile de Cloudflare desde los tests.
- En staging el reto se neutraliza del lado del servidor con un **sitekey de prueba** oficial
  (solo en staging), no desde el navegador automatizado. Ver
  [`turnstile-e2e-staging.md`](turnstile-e2e-staging.md).
- El test **no escribe la contraseña de Gmail**; la sesión se inicia a mano una vez (ver el
  [runbook](operations/runbook.md#app-del-paciente)).

## Datos en staging

- Correr las suites de **Citas** y **Atenciones** **crea datos reales** en staging (citas,
  atenciones, servicios iniciados, direcciones guardadas). Es parte de validar el *happy path*,
  pero conviene saberlo antes de correr "todo" en bucle. Detalle en el
  [runbook](operations/runbook.md#️-las-corridas-crean-datos-reales-en-staging).
- Todo apunta a **staging**, nunca a producción.

## Alcance

Este repo es solo automatización de QA contra entornos de **staging**. No gestiona
infraestructura ni secretos de producción.
