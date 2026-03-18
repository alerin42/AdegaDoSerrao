/**
 * ADEGA DO SERRÃO — App Entry Point
 * Pattern: Facade + Composition Root
 *
 * Este arquivo é o único ponto de montagem da aplicação.
 * Ele importa todos os módulos, registra rotas e conecta
 * os eventos globais. Nenhuma lógica de negócio vive aqui.
 *
 * Ordem de inicialização:
 *   1. Router (screens + pages)
 *   2. Auth (login screen)
 *   3. PDV
 *   4. Products + Categories
 *   5. Estoque
 *   6. Dashboard
 *   7. Users
 *   8. Home actions
 *   9. Header clock + nav
 */
'use strict';

import { EventBus, Router, Toast, Security, Fmt, $, $$ } from './utils.js';
import { Session, initLoginScreen }                      from './auth.js';
import { initPDV, CaixaState }                           from './pdv.js';
import { initProductsPage, renderProducts, renderCategories } from './products.js';
import { initDashboard, renderDashboard }                from './dashboard.js';
import { initUsersPage, renderUsers }                    from './users.js';
import { ProductRepo, CategoryRepo }                     from './db.js';

/* ══════════════════════════════════════════════════════
   1. ROUTER — register all screens and pages
══════════════════════════════════════════════════════ */
Router.register(
  {
    'home':  document.getElementById('s-home'),
    'login': document.getElementById('s-login'),
    'app':   document.getElementById('s-app'),
  },
  {
    'caixa':      document.getElementById('pg-caixa'),
    'produtos':   document.getElementById('pg-produtos'),
    'categorias': document.getElementById('pg-categorias'),
    'estoque':    document.getElementById('pg-estoque'),
    'dashboard':  document.getElementById('pg-dashboard'),
    'usuarios':   document.getElementById('pg-usuarios'),
  }
);

/* ══════════════════════════════════════════════════════
   2. AUTH
══════════════════════════════════════════════════════ */
initLoginScreen();

// Botão voltar no login
document.getElementById('btn-back-home')?.addEventListener('click',
  () => Router.goScreen('home')
);

// Quando loga → atualiza header
EventBus.on('auth:login', user => {
  document.getElementById('hdr-user-emoji').textContent = user.emoji;
  document.getElementById('hdr-user-name').textContent  = user.name;
  _updateHomeAlert();
});

// Quando desloga → home
EventBus.on('auth:logout', () => Router.goScreen('home'));

/* ══════════════════════════════════════════════════════
   3. PDV
══════════════════════════════════════════════════════ */
initPDV();

// Header clock (copia do relógio do PDV)
const clockHdr = document.getElementById('pdv-clock-hdr');
if (clockHdr) {
  setInterval(() => {
    clockHdr.textContent = new Date().toLocaleTimeString('pt-BR',
      { hour:'2-digit', minute:'2-digit' });
  }, 1000);
  clockHdr.textContent = new Date().toLocaleTimeString('pt-BR',
    { hour:'2-digit', minute:'2-digit' });
}

/* ══════════════════════════════════════════════════════
   4. PRODUCTS + CATEGORIES
══════════════════════════════════════════════════════ */
initProductsPage();

// Sugestões rápidas no modal de categoria
document.getElementById('cat-suggestions')?.addEventListener('click', e => {
  const pill = e.target.closest('[data-sug]');
  if (!pill) return;
  document.getElementById('cat-name').value  = pill.dataset.sug;
  document.getElementById('cat-icon').value  = pill.dataset.ico;
  document.getElementById('cat-color').value = pill.dataset.col;
  document.getElementById('cat-color-preview').style.background = pill.dataset.col;
});

/* ══════════════════════════════════════════════════════
   5. ESTOQUE PAGE
══════════════════════════════════════════════════════ */
function initEstoquePage() {
  // Filtros
  let _sf = '';
  let _sq = '';

  document.getElementById('stock-pills')?.addEventListener('click', e => {
    const pill = e.target.closest('[data-sf]');
    if (!pill) return;
    $$('#stock-pills .pill').forEach(p => p.classList.remove('active'));
    pill.classList.add('active');
    _sf = pill.dataset.sf;
    renderEstoque();
  });

  document.getElementById('stock-search')?.addEventListener('input', e => {
    _sq = e.target.value;
    renderEstoque();
  });

  // Botões ação rápida
  document.getElementById('btn-estoque-entrada')?.addEventListener('click', () => {
    // Abre modal de estoque sem produto pré-selecionado (selecionar via dropdown)
    _openGlobalStockModal('add');
  });
  document.getElementById('btn-estoque-ajuste')?.addEventListener('click', () => {
    _openGlobalStockModal('sub');
  });

  function renderEstoque() {
    const all = ProductRepo.getAll({ search: _sq });
    let list = all;
    if (_sf === 'critico') list = all.filter(p => p.stock === 0);
    if (_sf === 'baixo')   list = all.filter(p => p.stock > 0 && p.stock < p.minStock);
    if (_sf === 'ok')      list = all.filter(p => p.stock >= p.minStock);

    // métricas
    const m = document.getElementById('estoque-metrics');
    if (m) {
      const total    = all.length;
      const zeroed   = all.filter(p => p.stock === 0).length;
      const low      = all.filter(p => p.stock > 0 && p.stock < p.minStock).length;
      const ok       = all.filter(p => p.stock >= p.minStock).length;
      m.innerHTML = `
        <div class="mc" style="--mc-ac:var(--blue)">
          <div class="mc-label">Total de produtos</div>
          <div class="mc-val">${total}</div>
          <div class="mc-delta neu">cadastrados</div>
        </div>
        <div class="mc" style="--mc-ac:var(--red2)">
          <div class="mc-label">Zerados</div>
          <div class="mc-val">${zeroed}</div>
          <div class="mc-delta ${zeroed > 0 ? 'dn' : 'up'}">${zeroed > 0 ? 'Atenção' : 'Nenhum'}</div>
        </div>
        <div class="mc" style="--mc-ac:var(--amber)">
          <div class="mc-label">Estoque baixo</div>
          <div class="mc-val">${low}</div>
          <div class="mc-delta ${low > 0 ? 'dn' : 'up'}">${low > 0 ? 'Reposição' : 'OK'}</div>
        </div>
        <div class="mc" style="--mc-ac:var(--green2)">
          <div class="mc-label">Adequados</div>
          <div class="mc-val">${ok}</div>
          <div class="mc-delta up">em dia</div>
        </div>`;
    }

    const tbody = document.getElementById('stock-tb');
    const empty = document.getElementById('stock-empty');
    if (!tbody) return;

    if (!list.length) {
      tbody.innerHTML = '';
      if (empty) empty.style.display = '';
      return;
    }
    if (empty) empty.style.display = 'none';

    tbody.innerHTML = '';
    list.forEach(p => {
      const cat    = CategoryRepo.getById(p.categoryId);
      const pct    = p.minStock > 0 ? Math.min(100, (p.stock / p.minStock) * 100) : 100;
      const color  = p.stock === 0 ? 'var(--red2)' :
                     p.stock < p.minStock ? 'var(--amber)' : 'var(--green2)';
      const status = p.stock === 0 ? { cls:'badge-red',   label:'Zerado'  } :
                     p.stock < p.minStock ? { cls:'badge-amber', label:'Baixo'   } :
                     { cls:'badge-green', label:'OK' };
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="td-name">${Security.esc(p.name)}</td>
        <td>${cat ? `${Security.esc(cat.icon)} <span class="td-mono">${Security.esc(cat.name)}</span>` : '—'}</td>
        <td style="font-family:var(--mono);font-weight:700;font-size:14px;color:${color}">${p.stock}</td>
        <td class="td-mono">${p.minStock}</td>
        <td>
          <div class="stk-bar">
            <div class="stk-track"><div class="stk-fill" style="width:${pct}%;background:${color}"></div></div>
            <span class="badge ${status.cls}">${status.label}</span>
          </div>
        </td>
        <td>
          <button class="btn btn-green btn-sm" data-stock-id="${p.id}" data-op="add">＋ Entrada</button>
          <button class="btn btn-ghost btn-sm" data-stock-id="${p.id}" data-op="sub">− Saída</button>
        </td>`;
      tbody.appendChild(tr);
    });

    tbody.onclick = e => {
      const btn = e.target.closest('[data-stock-id]');
      if (!btn) return;
      const id = Number(btn.dataset.stockId);
      const op = btn.dataset.op;
      // Importa função de abrir modal do products.js
      import('./products.js').then(m => {
        m.openStockModal(id);
        // Pré-seleciona operação
        const sel = document.getElementById('stock-op');
        if (sel) sel.value = op;
      });
    };
  }

  // Expõe para ser chamada quando stock muda
  EventBus.on('stock:changed', () => {
    if (document.getElementById('pg-estoque')?.classList.contains('show')) {
      renderEstoque();
    }
    _updateHomeAlert();
  });
  EventBus.on('page:change', id => {
    if (id === 'estoque') renderEstoque();
  });

  // Renderiza inicial
  renderEstoque();
}

function _openGlobalStockModal(op) {
  // Modal de estoque genérico — sem produto pré-fixado, com select
  const overlay = document.getElementById('ov-stock');
  const nameEl  = document.getElementById('stock-prod-name');
  const curEl   = document.getElementById('stock-current');
  const minEl   = document.getElementById('stock-minstock');
  const opEl    = document.getElementById('stock-op');

  // Injetar select de produto no modal se não tiver
  let prodSel = document.getElementById('stock-prod-select');
  if (!prodSel) {
    prodSel = document.createElement('select');
    prodSel.id = 'stock-prod-select';
    prodSel.className = 'field-input';
    prodSel.style.marginBottom = '10px';
    const infoBlock = nameEl?.closest('div');
    if (infoBlock) infoBlock.before(prodSel);
  }

  const prods = ProductRepo.getAll({ onlyActive: false });
  prodSel.innerHTML = `<option value="">— Selecione o produto —</option>` +
    prods.map(p => `<option value="${p.id}">${Security.esc(p.name)} (estoque: ${p.stock})</option>`).join('');
  prodSel.style.display = '';

  prodSel.onchange = () => {
    const p = ProductRepo.getById(Number(prodSel.value));
    if (p) {
      if (nameEl) nameEl.textContent = p.name;
      if (curEl)  curEl.textContent  = p.stock;
      if (minEl)  minEl.textContent  = p.minStock;
    }
  };

  // Pré-seleciona operação
  if (opEl) opEl.value = op;
  if (nameEl) nameEl.textContent = '—';

  // Override do save para pegar produto do select
  const saveBtn = document.getElementById('btn-save-stock');
  if (saveBtn) {
    saveBtn._globalMode = true;
    saveBtn._origClick  = saveBtn.onclick;
  }

  overlay?.classList.add('show');
}

initEstoquePage();

/* ══════════════════════════════════════════════════════
   6. DASHBOARD
══════════════════════════════════════════════════════ */
initDashboard();

/* ══════════════════════════════════════════════════════
   7. USERS
══════════════════════════════════════════════════════ */
initUsersPage();

/* ══════════════════════════════════════════════════════
   8. HOME ACTIONS
══════════════════════════════════════════════════════ */
document.getElementById('s-home')?.addEventListener('click', e => {
  const card = e.target.closest('[data-dest]');
  if (!card) return;
  const dest = card.dataset.dest;
  // Sempre pede login
  _goToApp(dest);
});

document.getElementById('btn-home-gerenciar')?.addEventListener('click', () => _goToApp('usuarios'));
document.getElementById('btn-home-categorias')?.addEventListener('click', () => _goToApp('categorias'));

function _goToApp(page) {
  if (Session.user) {
    Router.goScreen('app');
    Router.goPage(page);
  } else {
    _loginDest = page;
    Router.goScreen('login');
  }
}

let _loginDest = 'caixa';
EventBus.on('auth:login', () => {
  Router.goScreen('app');
  Router.goPage(_loginDest);
});

/* ══════════════════════════════════════════════════════
   9. NAVIGATION — nav tabs
══════════════════════════════════════════════════════ */
document.querySelector('.app-nav')?.addEventListener('click', e => {
  const btn = e.target.closest('[data-page]');
  if (!btn) return;
  Router.goPage(btn.dataset.page);
});

/* ── Header user dropdown ── */
document.getElementById('hdr-user-btn')?.addEventListener('click', e => {
  e.stopPropagation();
  const ov = document.getElementById('ov-logout');
  if (ov) {
    const u = Session.user;
    document.getElementById('logout-info').textContent =
      u ? `${u.emoji} ${u.name} · ${u.role}` : '—';
    ov.classList.toggle('show');
  }
});
document.getElementById('ov-logout')?.addEventListener('click', e => {
  if (e.target === e.currentTarget) document.getElementById('ov-logout').classList.remove('show');
});
document.getElementById('btn-logout')?.addEventListener('click', () => {
  document.getElementById('ov-logout').classList.remove('show');
  Session.logout();
});
document.getElementById('btn-go-home')?.addEventListener('click', () => {
  document.getElementById('ov-logout').classList.remove('show');
  Router.goScreen('home');
});

/* ── Close modals on overlay click ── */
document.querySelectorAll('.overlay').forEach(ov => {
  if (ov.id === 'ov-logout') return; // tratado separado
  if (ov.id === 'ov-confirm') return; // tratado pelo confirm()
  ov.addEventListener('click', e => {
    if (e.target === ov) ov.classList.remove('show');
  });
});

/* ── Secondary cancel buttons ── */
[
  ['btn-cancel-abrir2',      'ov-abrir-caixa'],
  ['btn-cancel-fechar2',     'ov-fechar-caixa'],
  ['btn-cancel-sangria2',    'ov-sangria'],
  ['btn-cancel-suprimento2', 'ov-suprimento'],
  ['btn-close-receipt2',     'ov-receipt'],
].forEach(([btnId, ovId]) => {
  document.getElementById(btnId)?.addEventListener('click', () => {
    document.getElementById(ovId)?.classList.remove('show');
    if (ovId === 'ov-receipt') {
      // Nova venda ao fechar cupom
      import('./pdv.js').then(m => m.CaixaState && _newSaleIfNeeded());
    }
  });
});

/* ══════════════════════════════════════════════════════
   HOME BADGE — estoque crítico
══════════════════════════════════════════════════════ */
function _updateHomeAlert() {
  const badge = document.getElementById('home-badge-low');
  if (!badge) return;
  const n = ProductRepo.getLowStock().length;
  badge.style.display = n > 0 ? '' : 'none';
  badge.textContent   = n;
}
_updateHomeAlert();

/* ══════════════════════════════════════════════════════
   ESCAPE key closes topmost modal
══════════════════════════════════════════════════════ */
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  const open = [...document.querySelectorAll('.overlay.show')]
    .filter(el => el.id !== 'ov-logout' && el.id !== 'ov-confirm');
  if (open.length) open[open.length - 1].classList.remove('show');
});

/* ══════════════════════════════════════════════════════
   STOCK MODAL — override save when in "global" mode
   (produto selecionado via dropdown da pg-estoque)
══════════════════════════════════════════════════════ */
document.getElementById('btn-save-stock')?.addEventListener('click', async function() {
  // Se modal foi aberto via btn-estoque-entrada/ajuste, pegar produto do select
  const prodSel = document.getElementById('stock-prod-select');
  if (prodSel && prodSel.style.display !== 'none' && !prodSel.value) {
    // Modo global: precisa de produto selecionado
    const prodId = Number(prodSel.value);
    if (!prodId) { Toast.warn('Selecione um produto'); return; }
  }
}, { capture: true });

/* ══════════════════════════════════════════════════════
   RE-RENDER on page change
══════════════════════════════════════════════════════ */
EventBus.on('page:change', id => {
  if (id === 'produtos')   renderProducts();
  if (id === 'categorias') renderCategories();
  if (id === 'usuarios')   renderUsers();
  if (id === 'dashboard')  renderDashboard();
  // esconde select global de produto quando produto vier de fora
  const prodSel = document.getElementById('stock-prod-select');
  if (prodSel) prodSel.style.display = 'none';
});

EventBus.on('category:changed', () => {
  renderProducts();
  _updateHomeAlert();
});

function _newSaleIfNeeded() {
  import('./pdv.js').then(({ CaixaState }) => {
    if (!CaixaState.items.length) return;
    // cupom fechado sem clicar em "nova venda" — limpa de qualquer forma
  });
}

