# Pedido: habilitar E2E del login del paciente en staging (Turnstile)

**Para:** equipo de desarrollo (frontend + backend) de la app del paciente
**De:** QA / Automatización
**Entorno:** `app.staging.nueveonce.com` (solo staging, **no** producción)

## Contexto

La suite automatizada del **login passwordless por correo** (documento → canal correo →
enlace mágico → dashboard) está lista, pero se detiene en el paso del **Cloudflare
Turnstile**. En staging el reto es **interactivo** (checkbox *"Verifique que es un ser
humano"*): Cloudflare detecta el navegador automatizado y no emite el token, así que el
botón *"Enviar enlace al correo"* nunca se habilita. Esto pasa igual con Chromium y con
Chrome real.

No vamos a "resolver" ni "saltar" el reto desde la automatización (eso es evadir un control
anti-bot). La forma estándar y segura de automatizar un flujo con Turnstile es que **staging
no exija un reto humano para el tráfico de prueba**. Para eso necesitamos su ayuda.

## Pedido principal (recomendado): sitekey de prueba de Turnstile en staging

Cloudflare publica **claves de prueba oficiales** que siempre emiten un token válido, pensadas
justo para pruebas automatizadas. Pedimos que **solo en staging** se usen estas claves,
**detrás de una variable de entorno** (producción sigue con las claves reales, sin cambios):

| Dónde | Variable (ejemplo) | Valor de prueba |
|---|---|---|
| **Frontend** (widget) | `TURNSTILE_SITE_KEY` | `1x00000000000000000000AA` (siempre pasa, visible) — o `2x00000000000000000000AB` (siempre pasa, invisible) |
| **Backend** (`siteverify`) | `TURNSTILE_SECRET_KEY` | `1x0000000000000000000000000000000AA` |

Notas:
- Son claves **dummy oficiales de Cloudflare**, no secretos reales; pueden quedar en la config
  de staging sin riesgo.
- El par debe ser **coherente**: si el frontend usa el sitekey de prueba, el backend debe usar
  el secret de prueba (si no, `siteverify` rechaza el token).
- Debe quedar **env-gated**: solo staging. Producción conserva Turnstile real.
- Referencia Cloudflare: *Turnstile → Testing* (dummy sitekeys/secret keys).

Con esto, el widget emite el token solo, el backend lo valida y la suite corre **verde en
headless y en CI, sin ningún cambio del lado del test**.

## Alternativas equivalentes (si prefieren no tocar el sitekey)

1. **Bypass por cabecera secreta.** El backend salta la verificación de Turnstile cuando la
   petición trae una cabecera-token de prueba (p. ej. `x-e2e-bypass: <secreto>`), solo válida en
   staging. El runner de QA la envía; un usuario real nunca.
2. **IP allowlisteada.** Excluir del reto a la(s) IP(s) del runner de QA en la config de
   Cloudflare de staging.
3. **Endpoint de prueba (solo-staging).** Un endpoint que genere/devuelva el enlace mágico para
   el usuario de prueba **sin** el gate de Turnstile. El test lo llama y sigue con el resto del
   flujo real (Yopmail → dashboard).

## Qué ya está listo del lado de QA

- Suite `tests/login-nueve-once.spec.ts` + page object + helper de Yopmail, registrada en el
  panel como **"Login Nueve Once correo"**.
- Cuenta de prueba: **AUTOPRUEBAS QA**, cédula **V-7079765**, buzón
  **automatizacionqa1@yopmail.com**.
- En cuanto esté cualquiera de las opciones de arriba, la corrida pasa sola; no se requieren
  más cambios en el test.
