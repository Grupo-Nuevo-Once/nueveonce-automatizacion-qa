/**
 * Abre Chrome real con un PERFIL PERSISTENTE dedicado a Gmail, para iniciar sesión
 * A MANO una sola vez. La sesión queda guardada en tests/.auth/gmail-profile y el test
 * de login la reutiliza para abrir el correo de Nueve Once y seguir "Ingresar al portal",
 * sin escribir la contraseña (Google bloquea el login automático).
 *
 * Uso: node scripts/login-gmail.js
 */
const path = require('path');
const { chromium } = require('@playwright/test');

const PROFILE_DIR = path.join(__dirname, '..', 'tests', '.auth', 'gmail-profile');

const launchOpts = {
  headless: false,
  viewport: null,
  args: ['--disable-blink-features=AutomationControlled', '--start-maximized'],
  ignoreDefaultArgs: ['--enable-automation'],
};

(async () => {
  console.log('Perfil Gmail persistente:', PROFILE_DIR);

  // Siempre Chrome real (sin fallback a Chromium, que resetea el perfil por downgrade).
  const ctx = await chromium.launchPersistentContext(PROFILE_DIR, { ...launchOpts, channel: 'chrome' });
  const page = ctx.pages()[0] || (await ctx.newPage());
  await page.goto('https://mail.google.com/', { waitUntil: 'domcontentloaded' }).catch(() => {});

  console.log('\n=== QUÉ HACER EN LA VENTANA QUE SE ABRIÓ ===');
  console.log('1) Inicia sesión en Gmail con autopruebasqaqa@gmail.com y su clave.');
  console.log('2) OJO: si Google dice "este navegador o app podría no ser seguro" o pide una');
  console.log('   verificación rara, ese camino NO sirve: avísame y vamos con App Password.');
  console.log('3) Cuando veas tu BANDEJA DE ENTRADA, la sesión ya quedó guardada en el perfil.');
  console.log('4) CIERRA la ventana de Chrome para terminar.\n');
  console.log('Esperando a que cierres la ventana…');

  await new Promise((resolve) => ctx.on('close', resolve));
  console.log('Listo (sesión de Gmail guardada o ventana cerrada).');
  process.exit(0);
})().catch((e) => {
  console.error('Error:', e);
  process.exit(1);
});
