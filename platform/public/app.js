/* QA Agent Platform — frontend */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const state = { suites: [], baseUrl: '', filter: '', pollers: new Map() };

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
    }, 3200);
  }

  function fmtDuration(ms) {
    if (ms == null) return '';
    if (ms < 1000) return `${ms} ms`;
    return `${(ms / 1000).toFixed(1)} s`;
  }

  function fmtAgo(ts) {
    if (!ts) return '';
    const s = Math.round((Date.now() - ts) / 1000);
    if (s < 60) return `hace ${s}s`;
    const m = Math.round(s / 60);
    if (m < 60) return `hace ${m}m`;
    const h = Math.round(m / 60);
    return `hace ${h}h`;
  }

  function statusLabel(run) {
    if (!run) return { cls: 'sin', text: 'sin corridas' };
    const map = {
      running: { cls: 'running', text: 'corriendo…' },
      passed: { cls: 'passed', text: `pasó · ${fmtDuration(run.durationMs)}` },
      failed: { cls: 'failed', text: `falló · ${fmtDuration(run.durationMs)}` },
      error: { cls: 'error', text: 'error' },
    };
    return map[run.status] || { cls: 'sin', text: run.status };
  }

  // ---------- rendering ----------
  function render() {
    const host = $('#suites');
    host.innerHTML = '';
    const tpl = $('#suiteCard');
    const filtered = state.suites.filter((s) =>
      (s.name + ' ' + s.spec + ' ' + (s.tags || []).join(' '))
        .toLowerCase()
        .includes(state.filter.toLowerCase()),
    );

    if (!filtered.length) {
      host.innerHTML = '<div class="empty">No hay suites que coincidan.</div>';
    }

    for (const suite of filtered) {
      const node = tpl.content.cloneNode(true);
      const card = $('[data-suite]', node);
      card.dataset.id = suite.id;

      $('[data-name]', node).textContent = suite.name;
      $('[data-count]', node).textContent = `${suite.testCount} test${suite.testCount === 1 ? '' : 's'}`;
      $('[data-desc]', node).textContent = suite.description;
      $('[data-spec]', node).textContent = suite.spec;

      const tag = $('[data-tag]', node);
      if (suite.tags && suite.tags.length) {
        tag.textContent = suite.tags[0];
        tag.hidden = false;
      }

      const st = statusLabel(suite.lastRun);
      const status = $('[data-status]', node);
      status.textContent = suite.lastRun ? st.text : 'sin corridas';
      status.className = `status ${st.cls}`;

      if (!suite.specExists) {
        $('[data-run]', node).disabled = true;
        $('[data-run-headed]', node).disabled = true;
      }

      // Casos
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
          run(suite, { grep: c.name, label: c.name }),
        );
        casesEl.appendChild(row);
      }

      // Acciones
      $('[data-run]', node).addEventListener('click', () => run(suite, {}));
      $('[data-run-headed]', node).addEventListener('click', () => run(suite, { headed: true }));
      $('[data-vscode]', node).addEventListener('click', () => openEditor(suite));
      $('[data-toggle-cases]', node).addEventListener('click', (e) => {
        casesEl.hidden = !casesEl.hidden;
        e.target.textContent = casesEl.hidden ? 'Casos ▾' : 'Casos ▴';
      });

      host.appendChild(node);
    }

    $('#stats').textContent = `${state.suites.length} suite${state.suites.length === 1 ? '' : 's'} · ${state.suites.reduce((a, s) => a + s.testCount, 0)} casos`;
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // ---------- actions ----------
  async function load() {
    try {
      const data = await api('/api/suites');
      state.suites = data.suites;
      state.baseUrl = data.baseUrl;
      $('#targetLink').textContent = data.baseUrl;
      $('#targetLink').href = data.baseUrl;
      render();
    } catch (e) {
      toast('No se pudieron cargar las suites: ' + e.message, 'err');
    }
  }

  async function run(suite, { headed = false, grep = null, label = null } = {}) {
    try {
      openDrawer(suite, headed, label);
      const { id } = await api('/api/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ suiteId: suite.id, headed, grep }),
      });
      toast(`Ejecutando ${label || suite.name}${headed ? ' (visible)' : ''}…`);
      poll(id, suite);
    } catch (e) {
      toast('No se pudo iniciar: ' + e.message, 'err');
      setDrawerStatus('error');
    }
  }

  function poll(runId, suite) {
    stopPoll(suite.id);
    const tick = async () => {
      try {
        const r = await api(`/api/runs/${runId}`);
        $('#console').textContent = r.output || 'Sin salida todavía…';
        $('#console').scrollTop = $('#console').scrollHeight;
        $('#drawerMeta').textContent =
          `${fmtDuration(r.durationMs)}${r.headed ? ' · visible' : ''}${r.grep ? ' · ' + r.grep : ''}`;
        setDrawerStatus(r.status);

        if (r.status === 'running') return;

        stopPoll(suite.id);
        suite.lastRun = { status: r.status, durationMs: r.durationMs, finishedAt: r.finishedAt, headed: r.headed };
        render();
        if (r.status === 'passed') toast(`✓ ${suite.name}: pasó`, 'ok');
        else toast(`✕ ${suite.name}: ${r.status}`, 'err');
      } catch (e) {
        stopPoll(suite.id);
        setDrawerStatus('error');
      }
    };
    const h = setInterval(tick, 1000);
    state.pollers.set(suite.id, h);
    tick();
  }

  function stopPoll(suiteId) {
    const h = state.pollers.get(suiteId);
    if (h) { clearInterval(h); state.pollers.delete(suiteId); }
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

  async function runAll() {
    for (const s of state.suites) {
      if (s.specExists) await run(s, {});
    }
  }

  // ---------- drawer ----------
  function openDrawer(suite, headed, label) {
    $('#drawer').classList.add('open');
    $('#drawer').setAttribute('aria-hidden', 'false');
    $('#drawerSuite').textContent = label ? `${suite.name} · ${label}` : suite.name;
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

  // ---------- events ----------
  $('#refreshBtn').addEventListener('click', load);
  $('#runAllBtn').addEventListener('click', runAll);
  $('#drawerClose').addEventListener('click', () => {
    $('#drawer').classList.remove('open');
    $('#drawer').setAttribute('aria-hidden', 'true');
  });
  $('#search').addEventListener('input', (e) => { state.filter = e.target.value; render(); });

  load();
})();
