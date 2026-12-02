/**
 * QA Agent Platform — Nueve Once (SIGNO)
 * Servidor local del panel: lista las suites, las ejecuta con Playwright y
 * genera el reporte Allure. Una sola corrida activa a la vez.
 */
const express = require('express');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');

const ROOT = path.join(__dirname, '..');
require('dotenv').config({ path: path.join(ROOT, '.env') });

const suites = require('./suites');

const PORT = Number(process.env.PLATFORM_PORT) || 3100;
const BASE_URL = process.env.BASE_URL || 'https://signo.staging.nueveonce.com';
// App del paciente (Nueve Once) del mismo entorno; se muestra junto a la de SIGNO.
const APP_URL = process.env.APP_STAGING_BASE_URL || 'https://app.staging.nueveonce.com';
const ENV_LABEL = process.env.QA_ENV_LABEL || 'staging';
const QA_ORG = process.env.QA_ORG || ''; // opcional (SIGNO no es multi-organización)
const PROJECT_NAME = 'QA Agent Platform';
const PROJECT_SUBTITLE = 'Automatización E2E · Nueve Once (SIGNO)';

const PW_CLI = path.join(ROOT, 'node_modules', '@playwright', 'test', 'cli.js');
const RUNS_DIR = path.join(__dirname, 'runs');
const LAST_FILE = path.join(RUNS_DIR, 'last.json');
const ALLURE_RESULTS = path.join(ROOT, 'allure-results');
const ALLURE_REPORT = path.join(ROOT, 'allure-report');

// CLI de Allure (bundled por allure-commandline; usa el `java` del PATH).
const allureCommandline = require('allure-commandline');

fs.mkdirSync(RUNS_DIR, { recursive: true });

// ---- Estado de corridas ----
const runs = new Map(); // id -> run
let lastRunBySuite = loadLast(); // suiteId -> resumen (persistido en runs/last.json)
let activeRunId = null; // una sola corrida a la vez
let counter = 0;
// Resultado de la ÚLTIMA corrida de esta sesión del panel (no se persiste): es lo que
// alimenta los contadores "pasaron / fallaron". Arranca en null → 0 al iniciar el server.
let lastSessionRun = null;

function loadLast() {
  try {
    return JSON.parse(fs.readFileSync(LAST_FILE, 'utf8'));
  } catch {
    return {};
  }
}

function persistLast() {
  try {
    fs.writeFileSync(LAST_FILE, JSON.stringify(lastRunBySuite, null, 2), 'utf8');
  } catch (err) {
    console.error('No se pudo guardar el último resultado:', err.message);
  }
}

function findSuite(id) {
  return suites.find((s) => s.id === id);
}

function specAbs(suite) {
  return path.join(ROOT, suite.spec);
}

function specExists(suite) {
  return fs.existsSync(specAbs(suite));
}

/** Cantidad de casos declarados en el registro (fallback: cuenta test() en el spec). */
function caseCountOf(suite) {
  if (suite.cases && suite.cases.length) return suite.cases.length;
  try {
    const content = fs.readFileSync(specAbs(suite), 'utf8');
    const matches = content.match(/(^|[^.\w])test\s*\(/g);
    return matches ? matches.length : 0;
  } catch {
    return 0;
  }
}

/** Extrae los conteos del resumen final de Playwright ("N passed", "N failed"…). */
function parseCounts(log) {
  const pick = (re) => {
    const m = log.match(re);
    return m ? Number(m[1]) : 0;
  };
  return {
    passed: pick(/(\d+)\s+passed/i),
    failed: pick(/(\d+)\s+failed/i),
    flaky: pick(/(\d+)\s+flaky/i),
    skipped: pick(/(\d+)\s+skipped/i),
  };
}

// ---- Agregar caso: escribe un esqueleto test.fixme en el .spec ----
function caseStub(name, indent) {
  const q = name.replace(/'/g, "\\'");
  const c = name.replace(/\*\//g, '* /');
  return (
    `\n${indent}test('${q}', async ({ page }) => {\n` +
    `${indent}  test.fixme(true, 'Caso por implementar');\n` +
    `${indent}  // TODO: implementa el caso "${c}".\n` +
    `${indent}});\n`
  );
}

function addCaseToSpec(abs, name) {
  const src = fs.readFileSync(abs, 'utf8');
  if (/test\.describe\s*\(/.test(src)) {
    const idx = src.lastIndexOf('});');
    if (idx !== -1) {
      fs.writeFileSync(abs, src.slice(0, idx) + caseStub(name, '  ') + src.slice(idx), 'utf8');
      return;
    }
  }
  fs.writeFileSync(abs, src.replace(/\s*$/, '\n') + caseStub(name, ''), 'utf8');
}

function createSpecWithCase(abs, suite, name) {
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  const title = `${suite.name} · SIGNO (Nueve Once)`.replace(/'/g, "\\'");
  const q = name.replace(/'/g, "\\'");
  const c = name.replace(/\*\//g, '* /');
  const src =
    `import { test, expect } from '@playwright/test';\n\n` +
    `test.describe('${title}', () => {\n` +
    `  test('${q}', async ({ page }) => {\n` +
    `    test.fixme(true, 'Caso por implementar');\n` +
    `    // TODO: implementa el caso "${c}".\n` +
    `  });\n` +
    `});\n`;
  fs.writeFileSync(abs, src, 'utf8');
}

// ---- Lanzar una corrida de Playwright ----
/**
 * @param {{key:string,label:string,suiteIds:string[],specPaths:string[],headed:boolean,grep?:string|null}} opts
 */
function startRun(opts) {
  const id = `${opts.key}-${++counter}-${Date.now()}`;
  const args = [PW_CLI, 'test', ...opts.specPaths];
  if (opts.headed) args.push('--headed');
  if (opts.grep) args.push('--grep', opts.grep);

  // Resultados Allure frescos para esta corrida (el Trend se preserva al generar).
  try {
    fs.rmSync(ALLURE_RESULTS, { recursive: true, force: true });
  } catch {
    /* no-op */
  }

  const run = {
    id,
    label: opts.label,
    suiteIds: opts.suiteIds,
    suiteId: opts.suiteIds[0],
    headed: !!opts.headed,
    grep: opts.grep || null,
    status: 'running',
    startedAt: Date.now(),
    finishedAt: null,
    code: null,
    counts: null,
    reportReady: false,
    report: null,
    output: [],
  };
  runs.set(id, run);
  activeRunId = id;

  const env = { ...process.env, FORCE_COLOR: '0', CI: process.env.CI || '' };
  const child = spawn(process.execPath, args, { cwd: ROOT, env });

  const push = (chunk) => {
    run.output.push(chunk.toString());
    if (run.output.length > 4000) run.output.splice(0, run.output.length - 4000);
  };
  child.stdout.on('data', push);
  child.stderr.on('data', push);

  child.on('error', (err) => {
    run.status = 'error';
    run.output.push(`\n[ERROR] ${err.message}\n`);
    run.finishedAt = Date.now();
    if (activeRunId === id) activeRunId = null;
  });

  const finalize = (testCode, reportReady) => {
    run.code = testCode;
    run.status = testCode === 0 ? 'passed' : 'failed';
    run.finishedAt = Date.now();
    run.reportReady = reportReady;
    run.report = reportReady ? 'ready' : 'error';
    run.counts = parseCounts(run.output.join(''));
    // Contadores real-time del panel: reflejan esta última corrida de la sesión.
    lastSessionRun = {
      passed: run.counts.passed,
      failed: run.counts.failed,
      status: run.status,
      label: run.label,
      finishedAt: run.finishedAt,
    };
    try {
      fs.writeFileSync(path.join(RUNS_DIR, `${id}.log`), run.output.join(''), 'utf8');
    } catch {
      /* no-op */
    }
    const summary = {
      runId: id,
      status: run.status,
      headed: run.headed,
      startedAt: run.startedAt,
      finishedAt: run.finishedAt,
      durationMs: run.finishedAt - run.startedAt,
      code: testCode,
      counts: run.counts,
      reportReady,
    };
    for (const sid of run.suiteIds) lastRunBySuite[sid] = summary;
    persistLast();
    if (activeRunId === id) activeRunId = null;
  };

  // Al terminar el test, generamos el reporte Allure y recién ahí finalizamos.
  child.on('close', (testCode) => {
    push('\n[allure] generando reporte…\n');
    run.report = 'generating';
    // Preserva el historial para el Trend entre corridas.
    try {
      const histSrc = path.join(ALLURE_REPORT, 'history');
      if (fs.existsSync(histSrc)) {
        fs.cpSync(histSrc, path.join(ALLURE_RESULTS, 'history'), { recursive: true });
      }
    } catch {
      /* no-op */
    }
    try {
      const gen = allureCommandline(
        ['generate', ALLURE_RESULTS, '--clean', '-o', ALLURE_REPORT],
        { cwd: ROOT },
      );
      gen.on('exit', (genCode) => {
        if (genCode === 0) push('[allure] reporte listo en /report\n');
        else push(`[allure] no se pudo generar el reporte (código ${genCode}). ¿Java en el PATH?\n`);
        finalize(testCode, genCode === 0);
      });
      gen.on('error', (err) => {
        push(`[allure] error: ${err.message}\n`);
        finalize(testCode, false);
      });
    } catch (err) {
      push(`[allure] error: ${err.message}\n`);
      finalize(testCode, false);
    }
  });

  return run;
}

// ---- App ----
const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Reporte Allure (se genera tras cada corrida).
app.use('/report', express.static(ALLURE_REPORT));
app.use('/report', (_req, res) => {
  res
    .status(200)
    .type('html')
    .send(
      '<div style="font-family:sans-serif;padding:40px;color:#333">' +
        '<h3>Aún no hay reporte Allure.</h3>' +
        '<p>Ejecuta una suite y vuelve a abrir <b>Ver reporte</b>. Si no se genera, revisa que ' +
        '<b>Java</b> esté en el PATH (la CLI de Allure lo necesita).</p></div>',
    );
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    baseUrl: BASE_URL,
    port: PORT,
    playwrightInstalled: fs.existsSync(PW_CLI),
    reportReady: fs.existsSync(path.join(ALLURE_REPORT, 'index.html')),
  });
});

app.get('/api/meta', (_req, res) => {
  res.json({
    name: PROJECT_NAME,
    subtitle: PROJECT_SUBTITLE,
    envLabel: ENV_LABEL,
    baseUrl: BASE_URL,
    appUrl: APP_URL,
    // Tarjeta de contexto: organización si existe, si no el entorno.
    contextLabel: QA_ORG ? 'organización' : 'entorno',
    contextValue: QA_ORG || ENV_LABEL,
    port: PORT,
    credsReady: Boolean(process.env.QA_USERNAME && process.env.QA_PASSWORD),
    reportAvailable: fs.existsSync(path.join(ALLURE_REPORT, 'index.html')),
  });
});

app.get('/api/suites', (_req, res) => {
  const data = suites.map((s) => {
    const exists = specExists(s);
    return {
      id: s.id,
      name: s.name,
      category: s.category || 'Otras',
      spec: s.spec,
      description: s.description || '',
      tags: s.tags || [],
      cases: s.cases || [],
      specExists: exists,
      planned: !exists,
      caseCount: caseCountOf(s),
      lastRun: lastRunBySuite[s.id] || null,
      running: activeRunId ? runs.get(activeRunId)?.suiteIds.includes(s.id) : false,
    };
  });
  res.json({
    baseUrl: BASE_URL,
    appUrl: APP_URL,
    suites: data,
    activeRunId,
    // Contadores real-time (solo esta sesión del server; 0 si aún no se ha corrido nada).
    sessionStats: lastSessionRun
      ? { passed: lastSessionRun.passed, failed: lastSessionRun.failed, hasRun: true, finishedAt: lastSessionRun.finishedAt }
      : { passed: 0, failed: 0, hasRun: false },
  });
});

app.post('/api/run', (req, res) => {
  const { suiteId, headed, grep } = req.body || {};
  const suite = findSuite(suiteId);
  if (!suite) return res.status(400).json({ error: 'Suite desconocida' });
  if (!fs.existsSync(PW_CLI)) {
    return res
      .status(409)
      .json({ error: 'Playwright no está instalado. Corre: npm install && npm run install:browsers' });
  }
  if (!specExists(suite)) return res.status(400).json({ error: 'Esta suite aún no tiene archivo .spec (planeada)' });
  if (activeRunId) return res.status(409).json({ error: 'Ya hay una corrida en curso', activeRunId });

  // Validación de grep contra los casos registrados (evita inyección).
  let grepArg = null;
  if (grep) {
    const allowed = (suite.cases || []).some((c) => c.name === grep);
    if (!allowed) return res.status(400).json({ error: 'Caso de prueba no permitido' });
    grepArg = grep;
  }

  const run = startRun({
    key: suite.id,
    label: grepArg ? `${suite.name} · ${grepArg}` : suite.name,
    suiteIds: [suite.id],
    specPaths: [suite.spec],
    headed: !!headed,
    grep: grepArg,
  });
  res.json({ id: run.id });
});

app.post('/api/run-all', (req, res) => {
  if (!fs.existsSync(PW_CLI)) {
    return res
      .status(409)
      .json({ error: 'Playwright no está instalado. Corre: npm install && npm run install:browsers' });
  }
  if (activeRunId) return res.status(409).json({ error: 'Ya hay una corrida en curso', activeRunId });
  const runnable = suites.filter(specExists);
  if (runnable.length === 0) return res.status(400).json({ error: 'No hay suites automatizadas' });

  const run = startRun({
    key: 'all',
    label: 'Todas las suites',
    suiteIds: runnable.map((s) => s.id),
    specPaths: runnable.map((s) => s.spec),
    headed: Boolean(req.body && req.body.headed),
  });
  res.json({ id: run.id });
});

app.get('/api/runs/:id', (req, res) => {
  const run = runs.get(req.params.id);
  if (!run) return res.status(404).json({ error: 'Corrida no encontrada' });
  res.json({
    id: run.id,
    label: run.label,
    suiteId: run.suiteId,
    suiteIds: run.suiteIds,
    status: run.status,
    headed: run.headed,
    grep: run.grep,
    startedAt: run.startedAt,
    finishedAt: run.finishedAt,
    code: run.code,
    counts: run.counts,
    report: run.report,
    reportReady: run.reportReady,
    durationMs: (run.finishedAt || Date.now()) - run.startedAt,
    output: run.output.join(''),
  });
});

// Agrega un caso (test.fixme) al .spec de la suite. Si la suite es "planeada"
// (sin archivo), crea el spec con el primer caso.
app.post('/api/suites/:id/cases', (req, res) => {
  const suite = findSuite(req.params.id);
  if (!suite) return res.status(404).json({ error: 'Suite no encontrada' });
  const name = String((req.body && req.body.name) || '').trim();
  if (!name) return res.status(400).json({ error: 'El nombre del caso es obligatorio' });
  if (name.length > 120) return res.status(400).json({ error: 'El nombre es demasiado largo' });
  try {
    const abs = specAbs(suite);
    const created = !fs.existsSync(abs);
    if (created) createSpecWithCase(abs, suite, name);
    else addCaseToSpec(abs, name);
    res.json({ ok: true, created, file: suite.spec });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/open-editor', (req, res) => {
  const { file } = req.body || {};
  const suite = suites.find((s) => s.spec === file);
  if (!suite) return res.status(400).json({ error: 'Archivo no permitido' });
  const abs = path.join(ROOT, suite.spec);
  try {
    const child = spawn(`code "${ROOT}" "${abs}"`, {
      cwd: ROOT,
      shell: true,
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });
    child.on('error', () => {});
    child.unref();
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: 'No se pudo abrir VS Code' });
  }
});

app.listen(PORT, () => {
  /* eslint-disable no-console */
  console.log('');
  console.log('  ┌───────────────────────────────────────────────┐');
  console.log('  │  QA Agent Platform — Nueve Once (SIGNO)         │');
  console.log('  └───────────────────────────────────────────────┘');
  console.log(`  Panel:   http://localhost:${PORT}`);
  console.log(`  Target:  ${BASE_URL}`);
  console.log(`  Reporte: http://localhost:${PORT}/report`);
  if (!process.env.QA_USERNAME || !process.env.QA_PASSWORD) {
    console.log('  ⚠ Completa QA_USERNAME y QA_PASSWORD en .env para correr las suites.');
  }
  console.log('');
});
