/* QA Agent Platform — Nueve Once (SIGNO) · frontend */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);

  const state = {
    suites: [],
    meta: null,
    baseUrl: '',
    filter: '',
    pollTimer: null,
    collapsed: new Set(), // categorías plegadas (por nombre)
    sessionStats: { passed: 0, failed: 0, hasRun: false }, // real-time de esta sesión
  };

  // ---------- helpers ----------
  async function api(path, opts) {
    const res = await fetch(path, opts);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }

  function toast(msg, kind = '') {
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.textContent = msg;
    $('#toasts').appendChild(el);
    setTimeout(() => {
      el.style.transition = 'opacity .3s';
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 300);
    }, 3600);
  }

  function fmtDuration(ms) {
    if (ms == null) return '';
    if (ms < 1000) return `${ms} ms`;
    const s = ms / 1000;
    return s < 60 ? `${s.toFixed(1)} s` : `${Math.floor(s / 60)}m ${Math.round(s % 60)}s`;
  }

  function fmtAgo(ts) {
    if (!ts) return '';
    const s = Math.round((Date.now() - ts) / 1000);
    if (s < 60) return `hace ${s}s`;
    const m = Math.round(s / 60);
    if (m < 60) return `hace ${m}m`;
    const h = Math.round(m / 60);
    if (h < 24) return `hace ${h}h`;
    return new Date(ts).toLocaleDateString('es-CO');
  }

  function statusLabel(run) {
    if (!run) return { cls: 'sin', text: 'sin corridas' };
    const extra = [fmtDuration(run.durationMs), fmtAgo(run.finishedAt)].filter(Boolean).join(' · ');
    const map = {
      running: { cls: 'running', text: 'corriendo…' },
      passed: { cls: 'passed', text: `✓ pasó · ${extra}` },
      failed: { cls: 'failed', text: `✗ falló · ${extra}` },
      error: { cls: 'error', text: 'error' },
    };
    return map[run.status] || { cls: 'sin', text: run.status };
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // ---------- stats ----------
  function renderStats() {
    const s = state.suites;
    const automated = s.filter((x) => !x.planned);
    const cases = s.reduce((n, x) => n + (x.caseCount || 0), 0);
    // Pasaron / fallaron: contadores REAL-TIME de esta sesión del panel (los trae el
    // server en sessionStats). Arrancan en 0 al iniciar el server y reflejan la última
    // corrida; ya no se suman resultados persistidos de corridas viejas.
    const ss = state.sessionStats || { passed: 0, failed: 0 };

    $('#statSuites').textContent = `${automated.length}/${s.length}`;
    $('#statCases').textContent = cases;
    $('#statPassed').textContent = ss.passed || 0;
    $('#statFailed').textContent = ss.failed || 0;
    $('#stats').textContent = `${s.length} suite${s.length === 1 ? '' : 's'} · ${cases} casos`;
  }

  // ---------- rendering ----------
  // Construye una tarjeta de suite (fragmento DOM) con toda su lógica.
  function buildCard(suite, tpl) {
    const node = tpl.content.cloneNode(true);
    const card = $('[data-suite]', node);
    card.dataset.id = suite.id;
    if (suite.planned) card.classList.add('planned');

    $('[data-name]', node).textContent = suite.name;
    $('[data-count]', node).textContent = `${suite.caseCount} test${suite.caseCount === 1 ? '' : 's'}`;
    $('[data-desc]', node).textContent = suite.description;
    $('[data-spec]', node).textContent = suite.spec;

    const tag = $('[data-tag]', node);
    if (suite.tags && suite.tags.length) {
      tag.textContent = suite.tags[0];
      tag.hidden = false;
    }
    if (suite.planned) $('[data-planned]', node).hidden = false;

    const st = statusLabel(suite.running ? { status: 'running' } : suite.lastRun);
    const status = $('[data-status]', node);
    status.textContent = st.text;
    status.className = `status ${st.cls}`;

    if (suite.planned) {
      $('[data-run]', node).disabled = true;
      $('[data-run-headed]', node).disabled = true;
    }

    // Casos (del registro): nombre + descripción + correr individual (grep).
    const casesEl = $('[data-cases]', node);
    for (const c of suite.cases || []) {
      const row = document.createElement('div');
      row.className = 'case';
      row.innerHTML = `
        <div class="case-info">
          <div class="case-name">${escapeHtml(c.name)}</div>
          <div class="case-desc">${escapeHtml(c.description || '')}</div>
        </div>
        <button class="btn btn-ghost btn-sm" data-run-case>▶ Correr</button>`;
      $('[data-run-case]', row).addEventListener('click', () =>
        run(suite, { headed: $('#headedToggle').checked, grep: c.name, label: c.name }),
      );
      casesEl.appendChild(row);
    }

    // Acciones
    $('[data-run]', node).addEventListener('click', () => run(suite, { headed: $('#headedToggle').checked }));
    $('[data-run-headed]', node).addEventListener('click', () => run(suite, { headed: true }));
    $('[data-vscode]', node).addEventListener('click', () => openEditor(suite));
    $('[data-add-case]', node).addEventListener('click', () => addCase(suite));
    $('[data-toggle-cases]', node).addEventListener('click', (e) => {
      casesEl.hidden = !casesEl.hidden;
      e.target.textContent = casesEl.hidden ? 'Casos ▾' : 'Casos ▴';
    });

    return node;
  }

  function render() {
    const host = $('#suites');
    host.innerHTML = '';
    const tpl = $('#suiteCard');
    const q = state.filter.trim().toLowerCase();
    const filtered = state.suites.filter((s) =>
      (s.name + ' ' + s.spec + ' ' + (s.category || '') + ' ' + (s.tags || []).join(' '))
        .toLowerCase()
        .includes(q),
    );

    if (!filtered.length) {
      host.innerHTML = '<div class="empty">No hay suites que coincidan.</div>';
      renderStats();
      return;
    }

    // Agrupa por categoría, respetando el orden del registro (primera aparición
    // de cada categoría y orden de las suites dentro de ella).
    const order = [];
    const groups = new Map();
    for (const suite of filtered) {
      const cat = suite.category || 'Otras';
      if (!groups.has(cat)) {
        groups.set(cat, []);
        order.push(cat);
      }
      groups.get(cat).push(suite);
    }

    for (const cat of order) {
      const list = groups.get(cat);
      const collapsed = state.collapsed.has(cat);

      const group = document.createElement('section');
      group.className = collapsed ? 'suite-group collapsed' : 'suite-group';

      const head = document.createElement('button');
      head.type = 'button';
      head.className = 'suite-group-head';
      head.setAttribute('aria-expanded', String(!collapsed));
      head.innerHTML =
        '<span class="suite-group-caret" aria-hidden="true">▾</span>' +
        `<span class="suite-group-name">${escapeHtml(cat)}</span>` +
        `<span class="suite-group-count">${list.length} suite${list.length === 1 ? '' : 's'}</span>`;
      head.addEventListener('click', () => {
        if (state.collapsed.has(cat)) state.collapsed.delete(cat);
        else state.collapsed.add(cat);
        render();
      });
      group.appendChild(head);

      const body = document.createElement('div');
      body.className = 'suite-group-body';
      if (collapsed) body.hidden = true;
      for (const suite of list) body.appendChild(buildCard(suite, tpl));
      group.appendChild(body);

      host.appendChild(group);
    }

    renderStats();
  }

  // ---------- meta ----------
  async function loadMeta() {
    try {
      state.meta = await api('/api/meta');
      $('#projectName').textContent = state.meta.name;
      $('#projectSubtitle').textContent = state.meta.subtitle;
      $('#envBadge').textContent = state.meta.envLabel;
      if (state.meta.appUrl) {
        $('#appLink').textContent = state.meta.appUrl;
        $('#appLink').href = state.meta.appUrl;
      }
      document.title = `${state.meta.name} · Nueve Once`;
      $('#statContext').textContent = state.meta.contextValue;
      $('#statContextLabel').textContent = state.meta.contextLabel;
      $('#credsWarning').hidden = !!state.meta.credsReady;
    } catch (e) {
      /* la meta es opcional para el render de suites */
    }
  }

  // ---------- suites ----------
  async function load() {
    try {
      const data = await api('/api/suites');
      state.suites = data.suites;
      state.baseUrl = data.baseUrl;
      state.sessionStats = data.sessionStats || { passed: 0, failed: 0, hasRun: false };
      $('#targetLink').textContent = data.baseUrl;
      $('#targetLink').href = data.baseUrl;
      if (data.appUrl) {
        $('#appLink').textContent = data.appUrl;
        $('#appLink').href = data.appUrl;
      }
      render();
      if (data.activeRunId) follow(data.activeRunId);
    } catch (e) {
      toast('No se pudieron cargar las suites: ' + e.message, 'err');
    }
  }

  // ---------- correr ----------
  async function run(suite, { headed = false, grep = null, label = null } = {}) {
    try {
      openDrawer(label ? `${suite.name} · ${label}` : suite.name);
      const { id } = await api('/api/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ suiteId: suite.id, headed, grep }),
      });
      toast(`Ejecutando ${label || suite.name}${headed ? ' (visible)' : ''}…`);
      follow(id);
    } catch (e) {
      toast('No se pudo iniciar: ' + e.message, 'err');
      setDrawerStatus('error');
    }
  }

  async function runAll() {
    const headed = $('#headedToggle').checked;
    try {
      openDrawer('Todas las suites');
      const { id } = await api('/api/run-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ headed }),
      });
      toast(`Ejecutando todas las suites${headed ? ' (visible)' : ''}…`);
      follow(id);
    } catch (e) {
      toast('No se pudo iniciar: ' + e.message, 'err');
      setDrawerStatus('error');
    }
  }

  function follow(runId) {
    clearInterval(state.pollTimer);
    const tick = async () => {
      try {
        const r = await api(`/api/runs/${runId}`);
        const consoleEl = $('#console');
        const atBottom = consoleEl.scrollTop + consoleEl.clientHeight >= consoleEl.scrollHeight - 30;
        consoleEl.textContent = r.output || 'Sin salida todavía…';
        if (atBottom) consoleEl.scrollTop = consoleEl.scrollHeight;
        $('#drawerSuite').textContent = r.label || 'Corrida';
        const counts = r.counts ? ` · ${r.counts.passed}✓ ${r.counts.failed}✗` : '';
        $('#drawerMeta').textContent =
          `${fmtDuration(r.durationMs)}${r.headed ? ' · visible' : ''}${r.grep ? ' · ' + r.grep : ''}${counts}`;
        setDrawerStatus(r.status);

        if (r.status === 'running' || r.report === 'generating') return;

        clearInterval(state.pollTimer);
        if (r.status === 'passed') toast('✓ Corrida completada', 'ok');
        else toast(`✗ La corrida ${r.status === 'failed' ? 'falló' : r.status}`, 'err');
        if (r.report === 'ready') toast('Reporte Allure generado', 'ok');
        else if (r.report === 'error') toast('No se pudo generar el reporte Allure (¿Java?)', 'err');
        load();
        loadMeta();
      } catch (e) {
        clearInterval(state.pollTimer);
        setDrawerStatus('error');
        toast(e.message, 'err');
      }
    };
    tick();
    state.pollTimer = setInterval(tick, 1200);
  }

  async function openEditor(suite) {
    try {
      await api('/api/open-editor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ file: suite.spec }),
      });
      toast('Abriendo en VS Code…');
    } catch (e) {
      toast('No se pudo abrir VS Code: ' + e.message, 'err');
    }
  }

  async function addCase(suite) {
    const name = prompt(
      `Nuevo caso de prueba para «${suite.name}»:\n\n` +
        'Se agrega como esqueleto (test.fixme) en el .spec para que lo implementes.',
    );
    if (!name || !name.trim()) return;
    try {
      const r = await api(`/api/suites/${suite.id}/cases`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim() }),
      });
      toast(r.created ? `Suite iniciada con el caso en ${r.file}` : `Caso agregado en ${r.file}`, 'ok');
      load();
    } catch (e) {
      toast('No se pudo agregar el caso: ' + e.message, 'err');
    }
  }

  // ---------- drawer ----------
  function openDrawer(title) {
    $('#drawer').classList.add('open');
    $('#drawer').setAttribute('aria-hidden', 'false');
    $('#drawerSuite').textContent = title;
    $('#drawerMeta').textContent = '';
    $('#console').textContent = 'Iniciando corrida…';
    setDrawerStatus('running');
  }
  function setDrawerStatus(status) {
    const chip = $('#drawerStatus');
    const dot = $('#drawerDot');
    const map = { running: 'corriendo…', passed: 'pasó', failed: 'falló', error: 'error' };
    chip.textContent = map[status] || status;
    chip.className = `chip ${status}`;
    dot.className = `dot ${status}`;
  }

  // ---------- eventos ----------
  $('#refreshBtn').addEventListener('click', () => { load(); loadMeta(); });
  $('#runAllBtn').addEventListener('click', runAll);
  $('#drawerClose').addEventListener('click', () => {
    $('#drawer').classList.remove('open');
    $('#drawer').setAttribute('aria-hidden', 'true');
  });
  $('#search').addEventListener('input', (e) => { state.filter = e.target.value; render(); });

  // ---------- init ----------
  (async function init() {
    await loadMeta();
    await load();
  })();
})();
