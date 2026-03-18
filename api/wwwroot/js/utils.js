/**
 * ADEGA DO SERRÃO — Utilities
 * Patterns: Observer (EventBus), Singleton (Router), Command (Toast)
 */
'use strict';

/* ══════════════════════════════════════════════════════
   SECURITY
══════════════════════════════════════════════════════ */
export const Security = {
  esc(str) {
    if (str == null) return '';
    return String(str)
      .replace(/&/g,'&amp;').replace(/</g,'&lt;')
      .replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#x27;');
  },

  async sha256(msg) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(msg));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2,'0')).join('');
  },

  _limits: new Map(),
  checkRate(key, max=5, windowMs=120000) {
    const now = Date.now();
    const hits = (this._limits.get(key)||[]).filter(t => now-t < windowMs);
    if (hits.length >= max) return false;
    hits.push(now);
    this._limits.set(key, hits);
    return true;
  },
  clearRate(key) { this._limits.delete(key); },
  remaining(key, max=5, windowMs=120000) {
    const now = Date.now();
    const hits = (this._limits.get(key)||[]).filter(t => now-t < windowMs);
    return Math.max(0, max - hits.length);
  }
};

/* ══════════════════════════════════════════════════════
   EVENT BUS — Observer pattern
   Desacopla views de serviços sem imports cruzados
══════════════════════════════════════════════════════ */
export const EventBus = (() => {
  const _map = new Map();
  return {
    on(evt, fn) {
      if (!_map.has(evt)) _map.set(evt, new Set());
      _map.get(evt).add(fn);
      return () => _map.get(evt)?.delete(fn);
    },
    emit(evt, data) {
      _map.get(evt)?.forEach(fn => { try { fn(data); } catch(e) { console.error(evt, e); } });
    },
    once(evt, fn) {
      const wrap = d => { fn(d); _map.get(evt)?.delete(wrap); };
      this.on(evt, wrap);
    }
  };
})();

/* ══════════════════════════════════════════════════════
   ROUTER — hash-based, SPA pattern
══════════════════════════════════════════════════════ */
export const Router = (() => {
  let _screens = {}, _pages = {}, _current = { screen: null, page: null };

  function register(screens, pages) {
    _screens = screens;
    _pages   = pages;
  }

  function goScreen(id) {
    if (_current.screen === id) return;
    Object.values(_screens).forEach(el => el?.classList.remove('show'));
    _screens[id]?.classList.add('show');
    _current.screen = id;
    EventBus.emit('screen:change', id);
  }

  function goPage(id) {
    if (_current.page === id) return;
    Object.values(_pages).forEach(el => el?.classList.remove('show'));
    _pages[id]?.classList.add('show');

    // Atualiza nav
    document.querySelectorAll('.nav-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.page === id);
    });
    _current.page = id;
    EventBus.emit('page:change', id);
  }

  function current() { return { ..._current }; }

  return { register, goScreen, goPage, current };
})();

/* ══════════════════════════════════════════════════════
   TOAST — Command pattern
══════════════════════════════════════════════════════ */
export const Toast = (() => {
  function show(msg, type = 'info', duration = 3000) {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.style.borderLeftColor = { info:'var(--blue)', success:'var(--green2)', error:'var(--red2)', warn:'var(--amber)' }[type] || 'var(--b2)';
    el.style.borderLeftWidth = '3px';
    el.textContent = msg;
    root.prepend(el);
    setTimeout(() => {
      el.classList.add('out');
      el.addEventListener('animationend', () => el.remove());
    }, duration);
  }
  return {
    info:    (m, d) => show(m, 'info', d),
    success: (m, d) => show(m, 'success', d),
    error:   (m, d) => show(m, 'error', d),
    warn:    (m, d) => show(m, 'warn', d),
  };
})();

/* ══════════════════════════════════════════════════════
   CONFIRM DIALOG
══════════════════════════════════════════════════════ */
export function confirm(title, msg, btnLabel = 'Confirmar', danger = false) {
  return new Promise(resolve => {
    const overlay = document.getElementById('ov-confirm');
    document.getElementById('confirm-title').textContent = title;
    document.getElementById('confirm-msg').textContent   = msg;
    const btn = document.getElementById('confirm-ok');
    btn.textContent = btnLabel;
    btn.className   = `btn ${danger ? 'btn-red' : 'btn-gold'} btn-lg`;
    overlay.classList.add('show');
    const close = (val) => { overlay.classList.remove('show'); resolve(val); };
    btn.onclick = () => close(true);
    document.getElementById('confirm-cancel').onclick = () => close(false);
  });
}

/* ══════════════════════════════════════════════════════
   MODAL HELPERS
══════════════════════════════════════════════════════ */
export function openModal(id)  { document.getElementById(id)?.classList.add('show'); }
export function closeModal(id) { document.getElementById(id)?.classList.remove('show'); }

/* ══════════════════════════════════════════════════════
   FORMATTERS
══════════════════════════════════════════════════════ */
export const Fmt = {
  money: (v) => 'R$ ' + Number(v).toFixed(2).replace('.',','),
  pct:   (v) => Number(v).toFixed(1) + '%',
  qty:   (v) => Number(v).toLocaleString('pt-BR'),
  date:  (d) => new Date(d).toLocaleDateString('pt-BR'),
};

export function calcMargin(price, cost) {
  if (!price || !cost || price <= 0) return 0;
  return ((price - cost) / price) * 100;
}

/* ══════════════════════════════════════════════════════
   DOM HELPER
══════════════════════════════════════════════════════ */
export function $(sel, ctx = document) { return ctx.querySelector(sel); }
export function $$(sel, ctx = document) { return [...ctx.querySelectorAll(sel)]; }
