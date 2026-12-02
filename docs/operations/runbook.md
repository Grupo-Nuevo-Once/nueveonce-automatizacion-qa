# Runbook — operación día a día

Cómo correr las suites, leer el reporte y resolver los casos especiales.

## Correr las suites

Desde el **panel** (`npm run platform` → http://localhost:3100): botones **Ejecutar**,
**Ejecutar visible**, **Correr** un caso puntual, **Ver reporte** y abrir el `.spec.ts` en
**VS Code**, con la salida en vivo en la consola inferior.

Por **línea de comandos**:

```bash
npm test                 # todas las suites (headless) — en staging fallará por el anti-bot
npm run test:headed      # con navegador visible (lo normal para staging)
npm run test:login       # solo la suite de Login
npx playwright test tests/<suite>.spec.ts   # una suite puntual
```

> **staging bloquea headless.** Usa siempre modo visible (`HEADLESS=false` / "Ejecutar
> visible"). `SLOW_MO` (ms) controla qué tan lento se ve cada acción.

## Reporte Allure

El reporter `allure-playwright` escribe resultados en `allure-results/` en cada corrida. El
reporte HTML se genera en `allure-report/` y se sirve en **http://localhost:3100/report**. El
*Trend* se conserva entre corridas reusando el historial anterior. **Requiere Java** en el PATH.

```bash
npm run report           # genera y abre el reporte
npm run allure:generate  # solo genera allure-report/ desde allure-results/
```

## ⚠️ Las corridas crean datos reales en staging

Varias suites **escriben** en staging y esos datos se acumulan:

- **Citas – Especialistas** agenda una cita real.
- **Atenciones · Crear atención** y **· Crear atención + triaje** crean atenciones en la cola;
  la de triaje además **inicia un servicio real** ("Servicio iniciado").
- **Atenciones · Contacto + dirección** guarda una dirección nueva en el paciente de QA.

Es esperado (validan el *happy path* de escritura), pero tenlo presente al correr "todo"
repetidamente. Si se necesita, se puede agregar limpieza (cancelar atención / no finalizar).

## App del paciente

La suite "Login Nueve Once correo" valida el login por **enlace mágico** de
`app.staging.nueveonce.com`. Dos puntos resueltos:

### Turnstile de Cloudflare
En staging el reto es interactivo y Cloudflare no emite token a un navegador automatizado;
**resolver/saltar un CAPTCHA desde el test no es opción**. La solución fue de staging: servir
un **sitekey de prueba** de Turnstile (claves *dummy* oficiales que siempre emiten token),
solo en staging. Con eso la app resuelve el reto sola. Detalle en
[`../turnstile-e2e-staging.md`](../turnstile-e2e-staging.md).

### Lectura del correo — clic en "Ingresar al portal"
> 🔴 Yopmail pone un reto de Cloudflare frente a la bandeja, y el login automático de Gmail lo
> bloquea Google. Por eso el test **no escribe la contraseña** de Gmail.

**Por defecto — sesión de Gmail guardada.** Inicias sesión en Gmail **una vez a mano** en un
perfil persistente; el test reutiliza esa sesión, abre el correo **nuevo** de Nueve Once y da
clic en "Ingresar al portal" → dashboard.

```bash
node scripts/login-gmail.js        # abre Chrome real; inicia sesión a mano y cierra
npx playwright test tests/login-nueve-once.spec.ts
```

La sesión queda en `tests/.auth/gmail-profile` (ignorado por git). **Se omite** si no existe
ese perfil, para no romper "Ejecutar todo".

**Alternativa — lectura por API (CI / headless):** `tests/support/mail/read-magic-link.ts` lee
el enlace con `MAIL_API_PROVIDER` = `mailsac` (REST, `MAIL_API_KEY`) o `gmail` (IMAP con
`GMAIL_APP_PASSWORD`).

### Sesión del paciente (perfil persistente)
La suite `sesion-paciente.spec.ts` entra **ya logueada** reusando un perfil persistente, sin
tocar correo ni Turnstile:

```bash
node scripts/login-persistente.js  # Chrome real; completa el login y cierra
node scripts/verificar-sesion.js   # revisa si la sesión sigue viva
npx playwright test tests/sesion-paciente.spec.ts
```

> 🔴 **Siempre Chrome real** (`channel: 'chrome'`): abrir el perfil con el Chromium de
> Playwright dispara la protección de *downgrade* de Chrome y **resetea el perfil**. La sesión
> de Supabase **caduca**; cuando la suite empiece a caer en `/login`, vuelve a correr
> `login-persistente.js`.

## Sincronizar los dos repos

```bash
npm run sync             # empuja la rama actual a origin (jhonny) y a gno (org Grupo-Nuevo-Once)
```

Requisitos y detalle en [`../../README.md` → Sincronización](../../README.md#sincronización-a-dos-repositorios).

## Problemas comunes

- **"Access Restricted" / la corrida no avanza** → estás en headless; corre visible.
- **El reporte Allure no se genera** → falta **Java** en el PATH.
- **El panel no ve una suite nueva** → reinicia `npm run platform` (cachea `suites.js`).
- **La suite del paciente entra a `/login`** → la sesión caducó; renueva con
  `login-persistente.js` / `login-gmail.js`.
