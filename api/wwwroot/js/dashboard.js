/**
 * ADEGA DO SERRÃO — Dashboard
 * Consome dados reais do SaleRepo e CaixaState
 */
'use strict';
import { Security, Fmt, EventBus, Toast } from './utils.js';
import { SaleRepo, ProductRepo, RelatorioRepo, HttpClient } from './db.js';

export function initDashboard() {
  // Re-renderiza ao concluir venda
  EventBus.on('sale:completed',   () => { if (_isVisible()) renderDashboard(); });
  EventBus.on('stock:changed',    () => { if (_isVisible()) renderAlerts(); });
  EventBus.on('page:change',      id => { if (id === 'dashboard') renderDashboard(); });
  EventBus.on('caixa:fechado',    () => { if (_isVisible()) renderDashboard(); });

  _bindCsvButtons();

  document.getElementById('dash-period-bar')?.addEventListener('click', e => {
    const btn = e.target.closest('[data-period]');
    if (!btn) return;
    document.querySelectorAll('[data-period]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    renderDashboard(btn.dataset.period);
  });
}

let _period = 'diario';

export function renderDashboard(period) {
  if (period) _period = period;

  const sales = _getSalesByPeriod(_period);
  _renderMetrics(sales);
  _renderChart(sales);
  _renderFluxo();
  renderAlerts();
}

function _getSalesByPeriod(p) {
  const all = SaleRepo.getAll();
  const now = new Date();
  if (p === 'diario') {
    return all.filter(s => new Date(s.createdAt).toDateString() === now.toDateString());
  }
  if (p === 'semanal') {
    const cutoff = new Date(now); cutoff.setDate(now.getDate() - 7);
    return all.filter(s => new Date(s.createdAt) >= cutoff);
  }
  if (p === 'mensal') {
    return all.filter(s => {
      const d = new Date(s.createdAt);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });
  }
  return all;
}

function _renderMetrics(sales) {
  const total  = sales.reduce((s,v) => s + v.total, 0);
  const count  = sales.length;
  const ticket = count > 0 ? total / count : 0;
  const criticos = ProductRepo.getLowStock().length;

  const set = (id, val) => { const el = document.getElementById(id); if(el) el.textContent = val; };
  set('kpi-total',   Fmt.money(total));
  set('kpi-vendas',  String(count));
  set('kpi-ticket',  Fmt.money(ticket));
  set('kpi-criticos',String(criticos));

  // delta criticos
  const deltaEl = document.getElementById('kpi-criticos-delta');
  if (deltaEl) {
    deltaEl.textContent = criticos > 0 ? 'Reposição urgente' : 'Estoque OK';
    deltaEl.className   = `mc-delta ${criticos > 0 ? 'dn' : 'up'}`;
  }
}

function _renderChart(sales) {
  const chartEl = document.getElementById('dash-chart');
  const lblsEl  = document.getElementById('dash-chart-lbls');
  if (!chartEl) return;

  let bars = [];
  let lbls = [];

  if (_period === 'diario') {
    // Hora a hora (0-23)
    for (let h = 8; h <= 22; h++) {
      const hSales = sales.filter(s => new Date(s.createdAt).getHours() === h);
      bars.push({ val: hSales.reduce((a,s) => a+s.total, 0), count: hSales.length });
      lbls.push(`${h}h`);
    }
  } else if (_period === 'semanal') {
    const dias = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
    for (let d = 0; d < 7; d++) {
      const dSales = sales.filter(s => new Date(s.createdAt).getDay() === d);
      bars.push({ val: dSales.reduce((a,s) => a+s.total, 0), count: dSales.length });
      lbls.push(dias[d]);
    }
  } else {
    // Mensal — semanas
    for (let w = 1; w <= 5; w++) {
      const wSales = sales.filter(s => {
        const d = new Date(s.createdAt).getDate();
        return Math.ceil(d/7) === w;
      });
      bars.push({ val: wSales.reduce((a,s) => a+s.total, 0), count: wSales.length });
      lbls.push(`Sem ${w}`);
    }
  }

  const maxVal = Math.max(...bars.map(b => b.val), 1);
  const today  = new Date();

  chartEl.innerHTML = bars.map((b, i) => {
    const pct   = Math.round((b.val / maxVal) * 100);
    const isNow = _period === 'diario'   ? (i + 8 === today.getHours()) :
                  _period === 'semanal'  ? (i === today.getDay())       : (i === 3);
    const color = isNow ? '' : 'background:var(--p4)';
    return `<div class="chart-bar${isNow ? ' today' : ''}"
      style="height:${Math.max(4,pct)}%;${color}"
      title="${Fmt.money(b.val)} · ${b.count} venda(s)"></div>`;
  }).join('');

  if (lblsEl) {
    lblsEl.innerHTML = lbls.map(l =>
      `<div class="chart-lbl">${Security.esc(l)}</div>`
    ).join('');
  }
}

function _renderFluxo() {
  // Importa dinamicamente para evitar circular
  import('./pdv.js').then(({ CaixaState }) => {
    const el = document.getElementById('dash-fluxo');
    if (!el) return;
    const movs = CaixaState.movimentos || [];
    if (!movs.length) {
      el.innerHTML = '<div style="font-family:var(--mono);font-size:10px;color:var(--tx3);padding:8px 0">Nenhuma movimentação</div>';
      return;
    }
    el.innerHTML = movs.slice(-6).reverse().map(m => `
      <div class="flow-item">
        <div>
          <div class="flow-desc">${Security.esc(m.descricao)}</div>
          <div class="flow-time">${Security.esc(m.ts)}</div>
        </div>
        <div class="${m.tipo === 'sangria' ? 'flow-neg' : 'flow-pos'}">
          ${m.tipo === 'sangria' ? '-' : '+'}${Fmt.money(m.valor)}
        </div>
      </div>`).join('');
  });
}

function renderAlerts() {
  const el = document.getElementById('dash-alerts');
  if (!el) return;
  const criticos = ProductRepo.getLowStock();
  if (!criticos.length) {
    el.innerHTML = '<div style="font-family:var(--mono);font-size:10px;color:var(--green2);padding:8px 0">✓ Todos os produtos com estoque adequado</div>';
    return;
  }
  el.innerHTML = criticos.slice(0, 5).map(p => {
    const cls = p.stock === 0 ? 'alert-crit' : 'alert-warn';
    return `
      <div style="display:flex;align-items:center;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--b1)">
        <span style="font-size:12px">${Security.esc(p.name)}</span>
        <span class="badge ${p.stock === 0 ? 'badge-red' : 'badge-amber'}">${p.stock} / mín ${p.minStock}</span>
      </div>`;
  }).join('');
}

function _isVisible() {
  return document.getElementById('pg-dashboard')?.classList.contains('show');
}

/* ── BOTÕES CSV ────────────────────────────────── */
function _bindCsvButtons() {
  document.getElementById('btn-csv-vendas')?.addEventListener('click', async () => {
    const caixaId = HttpClient.getCaixaId();
    try {
      Toast.info('⏳ Gerando relatório de vendas…');
      await RelatorioRepo.vendasCsv(caixaId);
      Toast.success('✅ CSV de vendas baixado');
    } catch(e) { Toast.error(e.message); }
  });

  document.getElementById('btn-csv-estoque')?.addEventListener('click', async () => {
    try {
      Toast.info('⏳ Gerando relatório de estoque…');
      await RelatorioRepo.estoqueCsv();
      Toast.success('✅ CSV de estoque baixado');
    } catch(e) { Toast.error(e.message); }
  });

  document.getElementById('btn-csv-movimentacoes')?.addEventListener('click', async () => {
    const caixaId = HttpClient.getCaixaId();
    if (!caixaId) { Toast.warn('Abra o caixa para exportar movimentações'); return; }
    try {
      Toast.info('⏳ Gerando relatório de movimentações…');
      await RelatorioRepo.movimentacoesCsv(caixaId);
      Toast.success('✅ CSV de movimentações baixado');
    } catch(e) { Toast.error(e.message); }
  });
}

export { renderAlerts, _bindCsvButtons };
