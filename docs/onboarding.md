# Onboarding — poner a andar el proyecto

Pasos de cero a correr la primera suite. Para el uso diario, ver el
[`README.md`](../README.md); para operar y resolver problemas, el
[runbook](operations/runbook.md).

## 1. Requisitos

- **Node.js 22** (hay `.nvmrc`; con nvm: `nvm use`). Probado en Node 22.
- **npm**.
- **Java 8+** en el `PATH` — lo usa la CLI de Allure para generar el reporte.
- (Opcional) **VS Code** con el comando `code` en el `PATH`, para el botón **VS Code** del panel.

## 2. Instalar

```bash
npm install
npm run install:browsers   # descarga Chromium para Playwright
```

## 3. Configurar `.env`

```bash
cp .env.example .env        # Windows (PowerShell): copy .env.example .env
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

> `.env` está en `.gitignore`: **nunca** se sube. `SLOW_MO` es el retardo en ms entre cada
> acción en modo visible (súbelo para verlo más lento, `0` para velocidad normal).

Para la app del paciente (suite "Login Nueve Once correo") hay variables extra:
`APP_STAGING_BASE_URL`, `PATIENT_QA_DOC_TYPE`, `PATIENT_QA_DOC_NUMBER`, `PATIENT_QA_EMAIL`,
`MAIL_API_PROVIDER`, `MAIL_API_KEY`. Ver el [runbook](operations/runbook.md#app-del-paciente).

## 4. Correr

```bash
npm run platform         # panel web en http://localhost:3100
# o por línea de comandos:
npm run test:headed      # todas las suites (navegador visible)
npm run test:login       # solo Login
```

> ⚠️ **staging bloquea navegadores headless** (responde "Access Restricted" a headless y a
> clientes de datacenter). Las suites se corren en **modo visible** (`HEADLESS=false` o el
> botón **Ejecutar visible**). Detalle en el [runbook](operations/runbook.md).

## 5. (Opcional) sesiones guardadas para la app del paciente

Algunas suites del paciente reutilizan una sesión que inicias **una vez a mano** (Gmail o
perfil persistente), para no repetir el login por correo en cada corrida. Está todo en el
[runbook → app del paciente](operations/runbook.md#app-del-paciente).

## 6. (Opcional) segundo repo sincronizado

El repo vive en dos cuentas y se mantiene sincronizado con `npm run sync`. Ver
[`README.md` → Sincronización](../README.md#sincronización-a-dos-repositorios).
