#!/usr/bin/env node
/**
 * Sincroniza la rama actual a los DOS repositorios:
 *   - origin  -> jhonny100379-art/nueveonce-qa-automation
 *   - gno     -> Grupo-Nuevo-Once/nueveonce-automatizacion-qa (organización)
 *
 * Son cuentas de GitHub distintas, así que un `git push` normal no puede empujar
 * a ambos con la misma credencial. Este script empuja a cada remoto con la cuenta
 * que corresponde:
 *   - origin: la cuenta activa del gh CLI (jhonny100379-art).
 *   - gno: el repo está en la organización Grupo-Nuevo-Once; se empuja con la cuenta
 *     jcaballero-netizen (miembro de la org). Si existe la variable GH_TOKEN (token
 *     de esa cuenta), la usa; si no, hace `gh auth switch` a ella (requiere haberla
 *     autenticado una vez con `gh auth login`).
 *
 * Uso:
 *   node scripts/sync-push.js          # empuja la rama actual a ambos
 *   npm run sync                        # igual (alias)
 *   make sync                           # igual (alias)
 *
 * Multiplataforma (funciona en PowerShell, Git Bash y CI).
 */
const { execSync } = require('node:child_process');

const ORIGIN = 'origin';
const MIRROR = 'gno'; // remoto del repo en la organización Grupo-Nuevo-Once
const MIRROR_REPO = 'Grupo-Nuevo-Once/nueveonce-automatizacion-qa';
const MIRROR_ACCOUNT = 'jcaballero-netizen'; // cuenta (miembro de la org) que empuja el espejo
const MAIN_ACCOUNT = 'jhonny100379-art';
// Helper de credenciales one-shot: resetea la lista y usa solo la de gh.
const GH_CRED = '-c credential.helper= -c credential.helper="!gh auth git-credential"';

function run(cmd, opts = {}) {
  console.log(`> ${cmd}`);
  execSync(cmd, { stdio: 'inherit', ...opts });
}
function capture(cmd) {
  return execSync(cmd, { encoding: 'utf8' }).trim();
}
function remoteExists(name) {
  try {
    return capture('git remote').split(/\r?\n/).includes(name);
  } catch {
    return false;
  }
}

const branch = capture('git rev-parse --abbrev-ref HEAD');
console.log(`\n== Sincronizando rama "${branch}" a los dos repos ==\n`);

// 1) origin (cuenta activa). Se empuja SIN GH_TOKEN: ese token es de la otra cuenta
// y no debe usarse contra el repo de origin.
const envNoToken = { ...process.env };
delete envNoToken.GH_TOKEN;
run(`git push ${ORIGIN} ${branch}`, { env: envNoToken });

// 2) jcaballero (espejo en la otra cuenta)
if (!remoteExists(MIRROR)) {
  console.error(
    `\n[sync] No existe el remoto "${MIRROR}". Agrégalo con:\n` +
      `  git remote add ${MIRROR} https://github.com/${MIRROR_REPO}.git\n`
  );
  process.exit(1);
}

if (process.env.GH_TOKEN) {
  // El token de jcaballero-netizen va por GH_TOKEN (temporal; no se guarda).
  run(`git ${GH_CRED} push ${MIRROR} ${branch}`);
} else {
  // Sin token: cambia de cuenta en el gh CLI (requiere `gh auth login` previo).
  run(`gh auth switch --user ${MIRROR_ACCOUNT}`);
  try {
    run(`git ${GH_CRED} push ${MIRROR} ${branch}`);
  } finally {
    run(`gh auth switch --user ${MAIN_ACCOUNT}`);
  }
}

console.log('\n== Listo: ambos repos quedaron en el mismo commit ==\n');
