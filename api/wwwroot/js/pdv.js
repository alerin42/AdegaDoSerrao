/**
 * ADEGA DO SERRÃO — PDV / Caixa
 * Usa CaixaRepo e SaleRepo (fetch real).
 * Cancelamento de venda integrado com estorno no banco.
 */
'use strict';
import { Security, Toast, Fmt, EventBus, confirm, openModal, closeModal } from './utils.js';
import { ProductRepo, CaixaRepo, SaleRepo, RelatorioRepo } from './db.js';
import { Session } from './auth.js';

/* ══════════════════════════════════════════════════════════════
   ESTADO — persiste só enquanto a página está aberta
══════════════════════════════════════════════════════════════ */
export const CaixaState = {
  aberto:    false,
  caixaId:   null,
  fundo:     0,
  saldo:     0,
  vendaNum:  1,
  items:     [],
  historico: [],
  movimentos:[],
  totalDia:  0,
  payMethod: 'dinheiro',
  discType:  '%',
  npRaw:     '',
};

/* ══════════════════════════════════════════════════════════════
   INIT
══════════════════════════════════════════════════════════════ */
export function initPDV() {
  _bindBarcode();
  _bindNumpad();
  _bindPayMethods();
  _bindActions();
  _bindCaixaModals();
  _startClock();
  _renderItems();
  _renderStatusBar();

  // Se há caixa aberto no banco, recupera o estado
  EventBus.on('auth:login', _checkCaixaAberto);
}

async function _checkCaixaAberto() {
  try {
    const caixa = await CaixaRepo.getAberto();
    if (caixa) {
      CaixaState.aberto  = true;
      CaixaState.caixaId = caixa.caixaId;
      CaixaState.fundo   = caixa.fundoTroco;
      CaixaState.saldo   = caixa.saldoEsperado;
      CaixaState.totalDia = caixa.totalVendas;
      Session.setCaixaId(caixa.caixaId);
      _renderStatusBar();
      Toast.info(`📂 Caixa #${caixa.numeroCaixa} recuperado`);
    }
  } catch(_) { /* caixa fechado ou erro — ignora */ }
}

/* ── Clock ───────────────────────────────────────────────── */
function _startClock() {
  const el = document.getElementById('pdv-clock');
  if (!el) return;
  const tick = () => el.textContent = new Date().toLocaleTimeString('pt-BR',
    { hour:'2-digit', minute:'2-digit', second:'2-digit' });
  tick(); setInterval(tick, 1000);
}

/* ══════════════════════════════════════════════════════════════
   BARCODE / BUSCA
══════════════════════════════════════════════════════════════ */
function _bindBarcode() {
  const input    = document.getElementById('pdv-bc');
  const qtyInput = document.getElementById('pdv-qty');
  const results  = document.getElementById('pdv-results');
  if (!input) return;

  let _searchTimer = null;

  input.addEventListener('keydown', async e => {
    if (e.key === 'Enter') {
      clearTimeout(_searchTimer);
      const q   = input.value.trim();
      const qty = parseInt(qtyInput?.value) || 1;
      if (!q) return;

      try {
        // Tenta código de barras exato primeiro
        const byCode = await ProductRepo.getByBarcode(q).catch(() => null);
        if (byCode) {
          addItem(byCode, qty);
          input.value = '';
          if (qtyInput) qtyInput.value = 1;
          if (results)  results.innerHTML = '';
          return;
        }

        // Busca por nome
        const found = await ProductRepo.getAll({ search: q, onlyActive: true });
        if (found?.length === 1) {
          addItem(found[0], qty);
          input.value = '';
          if (results) results.innerHTML = '';
        } else if (found?.length > 1) {
          _showResults(found, results, input, qtyInput);
        } else {
          _flashInput(input);
          Toast.warn('Produto não encontrado');
        }
      } catch(err) { Toast.error(err.message); }
    }
    if (e.key === 'Escape') {
      if (results) results.innerHTML = '';
      input.value = '';
    }
  });

  input.addEventListener('input', () => {
    clearTimeout(_searchTimer);
    const q = input.value.trim();
    if (q.length < 2) { if (results) results.innerHTML = ''; return; }
    _searchTimer = setTimeout(async () => {
      try {
        const found = await ProductRepo.getAll({ search: q, onlyActive: true });
        if (found?.length) _showResults(found.slice(0, 8), results, input, qtyInput);
        else if (results) results.innerHTML = '';
      } catch(_) {}
    }, 220);
  });

  document.addEventListener('click', e => {
    if (!input.contains(e.target) && !results?.contains(e.target))
      if (results) results.innerHTML = '';
  });

  document.addEventListener('keydown', e => {
    const page = document.getElementById('pg-caixa');
    if (!page?.classList.contains('show')) return;
    if (e.key === 'F2') { e.preventDefault(); input.focus(); }
    if (e.key === 'F4') { e.preventDefault(); cancelSale(); }
  });
}

function _showResults(items, container, input, qtyInput) {
  if (!container) return;
  container.innerHTML = '';
  items.forEach(p => {
    const div = document.createElement('div');
    div.className = 'pdv-result-item';
    // A API retorna campos com nomes pt-BR: codigoBarras, precoVenda, estoqueAtual
    const name  = p.nome       ?? p.name;
    const cod   = p.codigoBarras ?? p.cod ?? '';
    const price = p.precoVenda ?? p.price ?? 0;
    const stock = p.estoqueAtual ?? p.stock ?? 0;
    div.innerHTML = `
      <div>
        <div class="pdv-result-name">${Security.esc(name)}</div>
        <div class="pdv-result-cod">${Security.esc(cod)} · estoque: ${stock}</div>
      </div>
      <div class="pdv-result-price">${Fmt.money(price)}</div>`;
    div.onclick = () => {
      const qty = parseInt(qtyInput?.value) || 1;
      addItem(p, qty);
      input.value = '';
      if (qtyInput) qtyInput.value = 1;
      container.innerHTML = '';
      input.focus();
    };
    container.appendChild(div);
  });
}

function _flashInput(el) {
  el.style.borderColor = 'var(--red)';
  setTimeout(() => el.style.borderColor = '', 600);
}

/* ══════════════════════════════════════════════════════════════
   ITENS
══════════════════════════════════════════════════════════════ */
export function addItem(product, qty = 1) {
  if (!CaixaState.aberto) {
    Toast.warn('Abra o caixa antes de vender');
    openModal('ov-abrir-caixa');
    return;
  }

  // Normaliza campos da API (pt-BR) ou do mock anterior
  const pid   = product.produtoId    ?? product.id;
  const name  = product.nome         ?? product.name;
  const cod   = product.codigoBarras ?? product.cod   ?? '';
  const price = product.precoVenda   ?? product.price ?? 0;
  const cost  = product.precoCusto   ?? product.cost  ?? 0;
  const stock = product.estoqueAtual ?? product.stock ?? 0;

  if (stock < qty) Toast.warn(`Estoque baixo. Disponível: ${stock}`);

  const existing = CaixaState.items.find(i => i.productId === pid);
  if (existing) {
    existing.qty  += qty;
    existing.total = existing.qty * existing.price;
  } else {
    CaixaState.items.push({ productId: pid, name, cod, qty, price, cost, total: price * qty });
  }
  _renderItems();
  _renderTotals();
  _renderDisplay(`${name} — ${Fmt.money(price)}`);
  document.getElementById('pdv-bc')?.focus();
}

function changeQty(productId, delta) {
  const item = CaixaState.items.find(i => i.productId === productId);
  if (!item) return;
  item.qty = Math.max(1, item.qty + delta);
  item.total = item.qty * item.price;
  _renderItems(); _renderTotals();
}

function removeItem(productId) {
  CaixaState.items = CaixaState.items.filter(i => i.productId !== productId);
  _renderItems(); _renderTotals(); _clearDisplay();
}

/* ── Render itens ──────────────────────────────────────────── */
function _renderItems() {
  const list  = document.getElementById('pdv-items');
  const empty = document.getElementById('pdv-empty');
  if (!list) return;
  if (!CaixaState.items.length) {
    list.innerHTML = '';
    if (empty) empty.style.display = 'flex';
    return;
  }
  if (empty) empty.style.display = 'none';
  list.innerHTML = '';
  CaixaState.items.forEach(item => {
    const row = document.createElement('div');
    row.className = 'pdv-item';
    row.innerHTML = `
      <div class="pdv-item-info">
        <div class="pdv-item-name">${Security.esc(item.name)}</div>
        <div class="pdv-item-cod">${Security.esc(item.cod)} · un. ${Fmt.money(item.price)}</div>
      </div>
      <div class="pdv-qty-ctrl">
        <button class="pdv-qbtn" data-pid="${item.productId}" data-delta="-1">−</button>
        <span class="pdv-qval">${item.qty}</span>
        <button class="pdv-qbtn" data-pid="${item.productId}" data-delta="+1">+</button>
      </div>
      <div class="pdv-item-total">${Fmt.money(item.total)}</div>
      <div class="pdv-item-del" data-del="${item.productId}" title="Remover">✕</div>`;
    list.appendChild(row);
  });
  list.onclick = e => {
    const btn = e.target.closest('[data-pid]');
    const del = e.target.closest('[data-del]');
    if (btn) changeQty(Number(btn.dataset.pid), Number(btn.dataset.delta));
    if (del) removeItem(Number(del.dataset.del));
  };
}

/* ── Totais ────────────────────────────────────────────────── */
function _getSub()  { return CaixaState.items.reduce((s,i) => s + i.total, 0); }
function _getDisc() {
  const val = parseFloat(document.getElementById('pdv-disc')?.value) || 0;
  const sub = _getSub();
  return CaixaState.discType === '%' ? sub * (val / 100) : Math.min(val, sub);
}
function _getTotal() { return Math.max(0, _getSub() - _getDisc()); }

function _renderTotals() {
  const total    = _getTotal();
  const received = parseInt(CaixaState.npRaw || '0') / 100;
  const change   = Math.max(0, received - total);
  const el  = document.getElementById('pdv-total');
  if (el) el.textContent = Fmt.money(total);
  const trocoEl = document.getElementById('pdv-troco');
  if (trocoEl) trocoEl.textContent = received > 0 ? Fmt.money(change) : '—';
  const recEl = document.getElementById('pdv-recebido');
  if (recEl) recEl.textContent = received > 0 ? Fmt.money(received) : '—';
}
function _renderDisplay(text) { const el = document.getElementById('pdv-disp-prod'); if (el) el.textContent = text; }
function _clearDisplay()      { const el = document.getElementById('pdv-disp-prod'); if (el) el.textContent = ''; }

function _renderStatusBar() {
  const vnumEl  = document.getElementById('pdv-vnum');
  const stateEl = document.getElementById('pdv-state');
  if (vnumEl)  vnumEl.textContent  = `#${String(CaixaState.vendaNum).padStart(4,'0')}`;
  if (stateEl) {
    stateEl.textContent = CaixaState.aberto ? '● CAIXA ABERTO' : '○ CAIXA FECHADO';
    stateEl.style.color = CaixaState.aberto ? 'var(--green2)' : 'var(--red2)';
  }
  const chip = document.getElementById('hdr-caixa-chip');
  if (chip) {
    chip.textContent = CaixaState.aberto ? '● Caixa aberto' : '○ Caixa fechado';
    chip.className   = `hdr-chip ${CaixaState.aberto ? 'ok' : 'err'}`;
  }
}

/* ══════════════════════════════════════════════════════════════
   NUMPAD
══════════════════════════════════════════════════════════════ */
function _bindNumpad() {
  document.getElementById('pdv-numpad')?.addEventListener('click', e => {
    const key = e.target.closest('[data-key]');
    if (!key) return;
    const k = key.dataset.key;
    if (k === 'del') { CaixaState.npRaw = CaixaState.npRaw.slice(0,-1); }
    else if (k === 'ok') { finalizeSale(); return; }
    else { if (CaixaState.npRaw.length < 8) CaixaState.npRaw += k; }
    _renderTotals();
  });
}

/* ══════════════════════════════════════════════════════════════
   PAY METHODS
══════════════════════════════════════════════════════════════ */
function _bindPayMethods() {
  document.getElementById('pdv-pay-grid')?.addEventListener('click', e => {
    const btn = e.target.closest('[data-pay]');
    if (!btn) return;
    CaixaState.payMethod = btn.dataset.pay;
    document.querySelectorAll('[data-pay]').forEach(b =>
      b.classList.toggle('active', b.dataset.pay === CaixaState.payMethod));
    if (CaixaState.payMethod !== 'dinheiro') { CaixaState.npRaw = ''; _renderTotals(); }
  });
}

/* ══════════════════════════════════════════════════════════════
   ACTIONS
══════════════════════════════════════════════════════════════ */
function _bindActions() {
  document.getElementById('btn-finalizar')?.addEventListener('click', finalizeSale);
  document.getElementById('btn-cancelar')?.addEventListener('click',  cancelSale);
  document.getElementById('btn-nova-venda')?.addEventListener('click', newSale);
  document.getElementById('btn-sangria')?.addEventListener('click',    openSangria);
  document.getElementById('btn-suprimento')?.addEventListener('click', openSuprimento);

  document.getElementById('pdv-disc-toggle')?.addEventListener('click', () => {
    CaixaState.discType = CaixaState.discType === '%' ? 'R$' : '%';
    document.getElementById('pdv-disc-toggle').textContent = CaixaState.discType;
    _renderTotals();
  });
  document.getElementById('pdv-disc')?.addEventListener('input', _renderTotals);
}

/* ── FINALIZAR ─────────────────────────────────────────────── */
async function finalizeSale() {
  if (!CaixaState.aberto)         { Toast.warn('Abra o caixa primeiro'); return; }
  if (!CaixaState.items.length)   { Toast.warn('Carrinho vazio'); return; }

  const total    = _getTotal();
  const received = CaixaState.payMethod === 'dinheiro'
    ? (parseInt(CaixaState.npRaw || '0') / 100) : total;

  if (CaixaState.payMethod === 'dinheiro' && received < total) {
    Toast.error('Valor recebido insuficiente'); return;
  }

  const change = Math.max(0, received - total);
  const btn    = document.getElementById('btn-finalizar');
  if (btn) { btn.disabled = true; btn.textContent = '⏳ Salvando…'; }

  try {
    const result = await SaleRepo.finalizar(CaixaState.caixaId, {
      subtotal:  _getSub(),
      discount:  _getDisc(),
      discType:  CaixaState.discType,
      total,
      received,
      change,
      payMethod: CaixaState.payMethod,
      items:     CaixaState.items,
    });

    // result.vendaId retornado pela API
    CaixaState.saldo   += total;
    CaixaState.totalDia += total;
    CaixaState.vendaNum++;

    const vendaId = result?.vendaId ?? result?.data?.vendaId;
    CaixaState.historico.push({ vendaId, total, change });

    _showReceipt(vendaId, total, change);
    EventBus.emit('sale:completed', { vendaId, total });
    EventBus.emit('stock:changed');
  } catch(e) {
    Toast.error(`Erro ao finalizar: ${e.message}`);
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = '✓ &nbsp;FINALIZAR VENDA'; }
  }
}

function _showReceipt(vendaId, total, change) {
  const el = document.getElementById('receipt-body');
  if (!el) return;
  const payLabels = { dinheiro:'Dinheiro', credito:'Cartão Crédito', debito:'Cartão Débito', pix:'PIX' };
  el.innerHTML = `
    <div style="text-align:center;margin-bottom:12px">
      <div style="font-size:28px">🍷</div>
      <div style="font-family:var(--serif);font-size:16px;color:var(--gold3)">Adega do Serrão</div>
      <div style="font-family:var(--mono);font-size:9px;color:var(--tx3)">
        Venda #${String(CaixaState.vendaNum-1).padStart(4,'0')} · ${new Date().toLocaleString('pt-BR')}
      </div>
    </div>
    <div style="border-top:1px dashed var(--b2);margin-bottom:10px"></div>
    ${CaixaState.items.map(i => `
      <div style="display:flex;justify-content:space-between;font-size:11px;padding:3px 0">
        <span>${Security.esc(i.name)}<br>
          <span style="font-family:var(--mono);font-size:9px;color:var(--tx3)">${i.qty}x ${Fmt.money(i.price)}</span>
        </span>
        <span style="font-family:var(--mono);font-weight:700">${Fmt.money(i.total)}</span>
      </div>`).join('')}
    <div style="border-top:1px dashed var(--b2);margin:10px 0"></div>
    <div style="display:flex;justify-content:space-between;font-family:var(--serif);font-size:18px;color:var(--gold3);margin-bottom:8px">
      <span>TOTAL</span><span>${Fmt.money(total)}</span>
    </div>
    <div style="display:flex;justify-content:space-between;font-family:var(--mono);font-size:10px;color:var(--tx2)">
      <span>${Security.esc(payLabels[CaixaState.payMethod] || CaixaState.payMethod)}</span>
    </div>
    ${change > 0 ? `
    <div style="display:flex;justify-content:space-between;font-family:var(--mono);font-size:12px;color:var(--green2);font-weight:700;margin-top:4px">
      <span>TROCO</span><span>${Fmt.money(change)}</span>
    </div>` : ''}
    ${vendaId ? `
    <div style="margin-top:12px;text-align:center">
      <button class="btn btn-ghost btn-sm" id="btn-pdf-cupom">🖨 Baixar PDF</button>
    </div>` : ''}
    <div style="text-align:center;margin-top:10px;font-family:var(--mono);font-size:9px;color:var(--tx3)">
      Obrigado pela preferência! 🍷
    </div>`;

  if (vendaId) {
    document.getElementById('btn-pdf-cupom')?.addEventListener('click', async () => {
      try {
        await RelatorioRepo.csvVendas(CaixaState.caixaId);
      } catch(e) { Toast.error(e.message); }
    });
  }

  openModal('ov-receipt');
}

export function newSale() {
  CaixaState.items  = [];
  CaixaState.npRaw  = '';
  const discEl = document.getElementById('pdv-disc');
  if (discEl) discEl.value = 0;
  _renderItems(); _renderTotals(); _clearDisplay(); _renderStatusBar();
  closeModal('ov-receipt');
  document.getElementById('pdv-bc')?.focus();
}

/* ── CANCELAR VENDA ────────────────────────────────────────── */
async function cancelSale() {
  if (!CaixaState.items.length) { Toast.warn('Nenhum item no carrinho'); return; }

  // Se a última venda foi concluída, oferece cancelamento no banco
  const last = CaixaState.historico.at(-1);
  if (last?.vendaId) {
    const ok = await confirm(
      '🚫 Cancelar venda',
      `Cancelar a venda #${String(CaixaState.vendaNum-1).padStart(4,'0')}?\n` +
      `O estoque será restituído e a venda ficará marcada como cancelada no histórico.`,
      'Cancelar venda', true
    );
    if (!ok) return;

    const btn = document.getElementById('btn-cancelar');
    if (btn) { btn.disabled = true; btn.textContent = '⏳'; }
    try {
      await SaleRepo.cancelar(last.vendaId);
      CaixaState.saldo   -= last.total;
      CaixaState.totalDia -= last.total;
      CaixaState.historico.pop();
      CaixaState.items = [];
      CaixaState.npRaw = '';
      _renderItems(); _renderTotals(); _clearDisplay(); _renderStatusBar();
      Toast.warn('🚫 Venda cancelada — estoque restituído');
      EventBus.emit('sale:cancelled', { vendaId: last.vendaId });
      EventBus.emit('stock:changed');
    } catch(e) {
      Toast.error(`Erro ao cancelar: ${e.message}`);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '✕ Cancelar'; }
    }
  } else {
    // Venda ainda não finalizada — limpa o carrinho
    if (!window.confirm('Limpar o carrinho atual?')) return;
    CaixaState.items = [];
    CaixaState.npRaw = '';
    _renderItems(); _renderTotals(); _clearDisplay();
    Toast.warn('🚫 Carrinho limpo');
  }
}

/* ══════════════════════════════════════════════════════════════
   ABERTURA / FECHAMENTO DE CAIXA
══════════════════════════════════════════════════════════════ */
function _bindCaixaModals() {
  document.getElementById('btn-open-caixa')?.addEventListener('click',     openAbrirCaixa);
  document.getElementById('btn-confirmar-abrir')?.addEventListener('click', confirmarAbertura);
  document.getElementById('btn-cancel-abrir')?.addEventListener('click',   () => closeModal('ov-abrir-caixa'));

  document.getElementById('btn-fechar-caixa')?.addEventListener('click',     openFecharCaixa);
  document.getElementById('btn-confirmar-fechar')?.addEventListener('click',  confirmarFechamento);
  document.getElementById('btn-cancel-fechar')?.addEventListener('click',    () => closeModal('ov-fechar-caixa'));
  document.getElementById('fec-contagem')?.addEventListener('input', updDiff);

  document.getElementById('btn-save-sangria')?.addEventListener('click',     saveSangria);
  document.getElementById('btn-cancel-sangria')?.addEventListener('click',   () => closeModal('ov-sangria'));
  document.getElementById('btn-save-suprimento')?.addEventListener('click',  saveSuprimento);
  document.getElementById('btn-cancel-suprimento')?.addEventListener('click',() => closeModal('ov-suprimento'));

  document.getElementById('btn-nova-venda-receipt')?.addEventListener('click', newSale);
  document.getElementById('btn-close-receipt')?.addEventListener('click',  () => { closeModal('ov-receipt'); newSale(); });
}

function openAbrirCaixa() {
  document.getElementById('aber-fundo').value = '';
  openModal('ov-abrir-caixa');
  document.getElementById('aber-fundo')?.focus();
}

async function confirmarAbertura() {
  const fundo  = parseFloat(document.getElementById('aber-fundo')?.value) || 0;
  const numero = `01`; // fixo por enquanto — poderia ser configurável
  const btn    = document.getElementById('btn-confirmar-abrir');
  if (btn) { btn.disabled = true; btn.textContent = '⏳ Abrindo…'; }
  try {
    const caixa = await CaixaRepo.abrir(numero, fundo);
    CaixaState.aberto  = true;
    CaixaState.caixaId = caixa.caixaId;
    CaixaState.fundo   = fundo;
    CaixaState.saldo   = fundo;
    Session.setCaixaId(caixa.caixaId);
    closeModal('ov-abrir-caixa');
    _renderStatusBar();
    Toast.success(`✅ Caixa aberto com fundo de ${Fmt.money(fundo)}`);
  } catch(e) { Toast.error(e.message); }
  finally { if (btn) { btn.disabled = false; btn.textContent = '✅ Abrir caixa'; } }
}

function openFecharCaixa() {
  if (!CaixaState.aberto) { Toast.warn('Caixa não está aberto'); return; }
  document.getElementById('fec-saldo-sistema').textContent = Fmt.money(CaixaState.saldo);
  document.getElementById('fec-vendas').textContent       = String(CaixaState.historico.length);
  document.getElementById('fec-total-dia').textContent    = Fmt.money(CaixaState.totalDia);
  document.getElementById('fec-contagem').value           = '';
  document.getElementById('fec-diff').textContent         = '—';
  openModal('ov-fechar-caixa');
}
function updDiff() {
  const contagem = parseFloat(document.getElementById('fec-contagem')?.value) || 0;
  const diff = contagem - CaixaState.saldo;
  const el   = document.getElementById('fec-diff');
  if (!el) return;
  el.textContent = (diff >= 0 ? '+' : '') + Fmt.money(diff);
  el.style.color = diff >= 0 ? 'var(--green2)' : 'var(--red2)';
}

async function confirmarFechamento() {
  const saldoFisico = parseFloat(document.getElementById('fec-contagem')?.value) || 0;
  const btn = document.getElementById('btn-confirmar-fechar');
  if (btn) { btn.disabled = true; btn.textContent = '⏳ Fechando…'; }
  try {
    await CaixaRepo.fechar(CaixaState.caixaId, saldoFisico);
    CaixaState.aberto  = false;
    CaixaState.caixaId = null;
    Session.setCaixaId(null);
    Toast.success('🔒 Caixa fechado com sucesso');
    closeModal('ov-fechar-caixa');
    _renderStatusBar();
    EventBus.emit('caixa:fechado', { total: CaixaState.totalDia });
  } catch(e) { Toast.error(e.message); }
  finally { if (btn) { btn.disabled = false; btn.textContent = '🔒 Confirmar fechamento'; } }
}

/* ── SANGRIA / SUPRIMENTO ──────────────────────────────────── */
function openSangria()    { document.getElementById('sang-val').value=''; document.getElementById('sang-desc').value=''; openModal('ov-sangria'); }
function openSuprimento() { document.getElementById('sup-val').value='';  document.getElementById('sup-desc').value='';  openModal('ov-suprimento'); }

async function saveSangria() {
  const val  = parseFloat(document.getElementById('sang-val')?.value) || 0;
  const desc = document.getElementById('sang-desc')?.value.trim() || 'Sangria';
  if (val <= 0) { Toast.error('Valor inválido'); return; }
  try {
    await CaixaRepo.movimentar(CaixaState.caixaId, 'sangria', val, desc);
    CaixaState.saldo -= val;
    closeModal('ov-sangria');
    _renderStatusBar();
    Toast.warn(`📤 Sangria: ${Fmt.money(val)}`);
    EventBus.emit('caixa:movimento', { tipo:'sangria', val });
  } catch(e) { Toast.error(e.message); }
}

async function saveSuprimento() {
  const val  = parseFloat(document.getElementById('sup-val')?.value) || 0;
  const desc = document.getElementById('sup-desc')?.value.trim() || 'Suprimento';
  if (val <= 0) { Toast.error('Valor inválido'); return; }
  try {
    await CaixaRepo.movimentar(CaixaState.caixaId, 'suprimento', val, desc);
    CaixaState.saldo += val;
    closeModal('ov-suprimento');
    _renderStatusBar();
    Toast.success(`📥 Suprimento: ${Fmt.money(val)}`);
    EventBus.emit('caixa:movimento', { tipo:'suprimento', val });
  } catch(e) { Toast.error(e.message); }
}
