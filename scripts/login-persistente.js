/**
 * Abre un Chrome con PERFIL PERSISTENTE para que inicies sesión A MANO una sola vez.
 * La sesión (token de Supabase en localStorage) queda guardada en el perfil de disco,
 * y las corridas futuras pueden reutilizarlo para entrar ya logueadas, sin tocar correo.
 *
 * Importante: Nueve Once entra por ENLACE MÁGICO, no por contraseña. En esta ventana
 * completas el login del paciente y pegas el enlace mágico (lo lees en tu Gmail como
 * prefieras). No hace falta loguear Gmail dentro de esta ventana.
 *
 * Uso:   node scripts/login-persistente.js
 * Luego: cierra la ventana de Chrome cuando veas el dashboard.
 */
const path = require('path');
const { chromium } = require('@playwright/test');
require('dotenv').config();

const PROFILE_DIR = path.join(__dirname, '..', 'tests', '.auth', 'patient-profile');
const APP = process.env.APP_STAGING_BASE_URL || 'https://app.staging.nueveonce.com';

const launchOpts = {
  headless: false,
  viewport: null,
  // Reduce señales de automatización (ayuda con filtros anti-bot si decides loguear Gmail).
  args: ['--disable-blink-features=AutomationControlled', '--start-maximized'],
  ignoreDefaultArgs: ['--enable-automation'],
};

(async () => {
  console.log('Perfil persistente:', PROFILE_DIR);

  // Siempre Chrome real (mismo navegador que luego reutiliza el perfil). Abrirlo con el
  // Chromium de Playwright dispara la protección de downgrade de Chrome y RESETEA el perfil.
  const ctx = await chromium.launchPersistentContext(PROFILE_DIR, { ...launchOpts, channel: 'chrome' });

  const page = ctx.pages()[0] || (await ctx.newPage());
  await page.goto(`${APP}/login`, { waitUntil: 'domcontentloaded' }).catch(() => {});

  console.log('\n=== QUÉ HACER EN LA VENTANA QUE SE ABRIÓ ===');
  console.log('1) Completa el login de Nueve Once: documento -> canal correo -> Turnstile -> "Enviar enlace".');
  console.log('2) Abre el enlace mágico desde tu Gmail (como prefieras) y pégalo en la barra de ESTA ventana.');
  console.log('3) Cuando veas el dashboard ("Hola, ..."), la sesión ya quedó guardada en el perfil.');
  console.log('4) CIERRA la ventana de Chrome para terminar.\n');
  console.log('Esperando a que cierres la ventana…');

  await new Promise((resolve) => ctx.on('close', resolve));
  console.log('Sesión guardada en el perfil persistente. Listo.');
  process.exit(0);
})().catch((e) => {
  console.error('Error:', e);
  process.exit(1);
});
