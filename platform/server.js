/**
 * QA Agent Platform — Nueve Once (SIGNO)
 * Servidor local del panel: lista suites y las ejecuta con Playwright.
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
const PW_CLI = path.join(ROOT, 'node_modules', '@playwright', 'test', 'cli.js');
const RUNS_DIR = path.join(__dirname, 'runs');
const ALLURE_RESULTS = path.join(ROOT, 'allure-results');
const ALLURE_REPORT = path.join(ROOT, 'allure-report');

// CLI de Allure (bundled por allure-commandline; usa el `java` del PATH).
const allureCommandline = require('allure-commandline');

fs.mkdirSync(RUNS_DIR, { recursive: true });

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Reporte Allure (se genera tras cada corrida).
app.use('/report', express.static(ALLURE_REPORT));
app.use('/report', (_req, res) => {
  res
    .status(404)
    .send(
      '<div style="font-family:sans-serif;padding:40px;color:#333">' +
        '<h3>Aún no hay reporte Allure.</h3>' +
        '<p>Ejecuta una suite y vuelve a abrir <b>Ver reporte</b>.</p></div>',
    );
});

// ---- Estado de corridas en memoria ----
const runs = new Map(); // id -> run
const lastRunBySuite = new Map(); // suiteId -> resumen
let counter = 0;

function findSuite(id) {
  return suites.find((s) => s.id === id);
}

function countTests(specPath) {
  try {
    const content = fs.readFileSync(path.join(ROOT, specPath), 'utf8');
    const matches = content.match(/(^|[^.\w])test\s*\(/g);
    return matches ? matches.length : 0;
  } catch {
    return 0;
  }
}

// ---- API ----
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    baseUrl: BASE_URL,
    port: PORT,
    playwrightInstalled: fs.existsSync(PW_CLI),
    reportReady: fs.existsSync(path.join(ALLURE_REPORT, 'index.html')),
  });
});

app.get('/api/suites', (_req, res) => {
  const data = suites.map((s) => ({
    id: s.id,
    name: s.name,
    spec: s.spec,
    description: s.description || '',
    tags: s.tags || [],
    cases: s.cases || [],
    specExists: fs.existsSync(path.join(ROOT, s.spec)),
    testCount: (s.cases && s.cases.length) || countTests(s.spec),
    lastRun: lastRunBySuite.get(s.id) || null,
  }));
  res.json({ baseUrl: BASE_URL, suites: data });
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

  // Validación de grep contra los casos registrados (evita inyección).
  let grepArg = null;
  if (grep) {
    const allowed = (suite.cases || []).some((c) => c.name === grep);
    if (!allowed) return res.status(400).json({ error: 'Caso de prueba no permitido' });
    grepArg = grep;
  }

  const id = `run-${++counter}-${Date.now()}`;
  const args = [PW_CLI, 'test', suite.spec];
  if (headed) args.push('--headed');
  if (grepArg) args.push('--grep', grepArg);

  // Resultados Allure frescos para esta corrida (el Trend se preserva al generar).
  try {
    fs.rmSync(ALLURE_RESULTS, { recursive: true, force: true });
  } catch {
    /* no-op */
  }

  const run = {
    id,
    suiteId,
    suiteName: suite.name,
    headed: !!headed,
    grep: grepArg,
    status: 'running',
    startedAt: Date.now(),
    finishedAt: null,
    code: null,
    output: [],
  };
  runs.set(id, run);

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
  });

  const finalize = (testCode, reportReady) => {
    run.code = testCode;
    run.status = testCode === 0 ? 'passed' : 'failed';
    run.finishedAt = Date.now();
    run.reportReady = reportReady;
    try {
      fs.writeFileSync(path.join(RUNS_DIR, `${id}.log`), run.output.join(''), 'utf8');
    } catch {
      /* no-op */
    }
    lastRunBySuite.set(suiteId, {
      id,
      status: run.status,
      headed: run.headed,
      finishedAt: run.finishedAt,
      durationMs: run.finishedAt - run.startedAt,
      reportReady,
    });
  };

  // Al terminar el test, generamos el reporte Allure y recién ahí finalizamos.
  child.on('close', (testCode) => {
    push('\n[allure] generando reporte…\n');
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

  res.json({ id });
});

app.get('/api/runs/:id', (req, res) => {
  const run = runs.get(req.params.id);
  if (!run) return res.status(404).json({ error: 'Corrida no encontrada' });
  res.json({
    id: run.id,
    suiteId: run.suiteId,
    suiteName: run.suiteName,
    status: run.status,
    headed: run.headed,
    grep: run.grep,
    startedAt: run.startedAt,
    finishedAt: run.finishedAt,
    code: run.code,
    reportReady: run.reportReady || false,
    durationMs: (run.finishedAt || Date.now()) - run.startedAt,
    output: run.output.join(''),
  });
});

app.post('/api/open-editor', (req, res) => {
  const { file } = req.body || {};
  const suite = suites.find((s) => s.spec === file);
  if (!suite) return res.status(400).json({ error: 'Archivo no permitido' });
  const abs = path.join(ROOT, suite.spec);
  try {
    const child = spawn(`code -g "${abs}"`, {
      cwd: ROOT,
      shell: true,
      detached: true,
      stdio: 'ignore',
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
  console.log('');
});
