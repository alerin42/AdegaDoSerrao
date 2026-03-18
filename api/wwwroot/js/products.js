/**
 * ADEGA DO SERRÃO — Products & Categories View
 * Pattern: MVC (View + Controller separados do Model/Repo)
 *
 * Funcionalidades:
 *  - CRUD completo de Categorias (criar, editar, excluir)
 *  - CRUD completo de Produtos (criar, editar, excluir, ativar/desativar)
 *  - Ajuste e entrada de estoque diretamente na tabela
 *  - Filtro por categoria + busca em tempo real
 *  - Preview de margem em tempo real
 */
'use strict';
import { Security, Toast, Fmt, calcMargin, openModal, closeModal, confirm, $, EventBus } from './utils.js';
import { ProductRepo, CategoryRepo, ValidationError, BusinessError } from './db.js';
import { Session } from './auth.js';

/* ══════════════════════════════════════════════════════
   PRODUCTS PAGE CONTROLLER
══════════════════════════════════════════════════════ */
export function initProductsPage() {
  _bindFilters();
  _bindProductModal();
  _bindStockModal();
  _bindCategoryPage();
  renderProducts();

  // Reage a mudanças externas (ex: venda abate estoque)
  EventBus.on('stock:changed', renderProducts);
}

/* ── State ────────────────────────────────────────── */
let _filterCat  = null;
let _filterText = '';
let _editingId  = null; // null = criar novo

/* ══════════════════════════════════════════════════════
   RENDER
══════════════════════════════════════════════════════ */
export function renderProducts() {
  const products = ProductRepo.getAll({
    categoryId: _filterCat,
    search:     _filterText,
  });

  const tbody = document.getElementById('prod-tb');
  const empty = document.getElementById('prod-empty');
  const count = document.getElementById('prod-count');

  if (count) count.textContent = `${products.length} produto(s)`;

  if (!products.length) {
    tbody.innerHTML = '';
    if (empty) empty.style.display = '';
    return;
  }
  if (empty) empty.style.display = 'none';

  tbody.innerHTML = '';
  products.forEach(p => {
    const cat = CategoryRepo.getById(p.categoryId);
    const margin = calcMargin(p.price, p.cost);
    const stockStatus = _stockStatus(p);
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>
        <div class="td-name">${Security.esc(p.name)}</div>
        <div class="td-mono">${Security.esc(p.cod)}</div>
      </td>
      <td>
        ${cat ? `<span style="display:inline-flex;align-items:center;gap:5px">
          <span>${Security.esc(cat.icon)}</span>
          <span class="badge badge-ghost">${Security.esc(cat.name)}</span>
        </span>` : '—'}
      </td>
      <td>${_renderStockBar(p)}</td>
      <td class="td-mono" style="color:var(--gold3);font-weight:700">${Fmt.money(p.price)}</td>
      <td class="td-mono">${Fmt.money(p.cost)}</td>
      <td>
        <span class="badge ${margin >= 35 ? 'badge-green' : margin >= 20 ? 'badge-amber' : 'badge-red'}">
          ${Fmt.pct(margin)}
        </span>
      </td>
      <td><span class="badge ${stockStatus.cls}">${stockStatus.label}</span></td>
      <td class="td-acts">
        <button class="btn btn-ghost btn-sm" data-act="stock"  data-id="${p.id}" title="Ajustar estoque">📦</button>
        <button class="btn btn-blue btn-sm"  data-act="edit"   data-id="${p.id}" title="Editar">✏️</button>
        <button class="btn btn-red btn-sm"   data-act="delete" data-id="${p.id}" title="Excluir">🗑</button>
      </td>`;
    tbody.appendChild(tr);
  });

  // Event delegation na tabela — 1 listener para todos os botões
  tbody.onclick = e => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const id  = Number(btn.dataset.id);
    const act = btn.dataset.act;
    if (act === 'edit')   openEditProduct(id);
    if (act === 'delete') deleteProduct(id);
    if (act === 'stock')  openStockModal(id);
  };
}

function _renderStockBar(p) {
  const pct   = p.minStock > 0 ? Math.min(100, (p.stock / p.minStock) * 100) : 100;
  const color = p.stock === 0 ? 'var(--red2)' :
                p.stock < p.minStock ? 'var(--amber)' : 'var(--green2)';
  return `
    <div class="stk-bar">
      <div class="stk-track">
        <div class="stk-fill" style="width:${pct}%;background:${color}"></div>
      </div>
      <span class="stk-lbl">${p.stock}</span>
    </div>`;
}

function _stockStatus(p) {
  if (p.stock === 0)           return { cls:'badge-red',   label:'Zerado'  };
  if (p.stock < p.minStock)    return { cls:'badge-amber', label:'Baixo'   };
  if (p.stock < p.minStock*2)  return { cls:'badge-blue',  label:'Regular' };
  return                              { cls:'badge-green', label:'OK'      };
}

/* ══════════════════════════════════════════════════════
   FILTERS
══════════════════════════════════════════════════════ */
function _bindFilters() {
  // Pills de categoria
  _renderCategoryPills();

  // Busca
  document.getElementById('prod-search')?.addEventListener('input', e => {
    _filterText = e.target.value;
    renderProducts();
  });

  // Recarrega pills ao criar/editar categoria
  EventBus.on('category:changed', _renderCategoryPills);
}

function _renderCategoryPills() {
  const container = document.getElementById('cat-pills');
  if (!container) return;
  const cats = CategoryRepo.getAll();
  container.innerHTML = `<div class="pill active" data-cat="">Todos</div>` +
    cats.map(c => `<div class="pill" data-cat="${c.id}">${Security.esc(c.icon)} ${Security.esc(c.name)}</div>`).join('');

  container.onclick = e => {
    const pill = e.target.closest('.pill');
    if (!pill) return;
    container.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
    pill.classList.add('active');
    _filterCat = pill.dataset.cat ? Number(pill.dataset.cat) : null;
    renderProducts();
  };
}

/* ══════════════════════════════════════════════════════
   PRODUCT MODAL — CREATE / EDIT
══════════════════════════════════════════════════════ */
function _bindProductModal() {
  // Preenche select de categorias
  _fillCategorySelect('prod-cat');

  // Preview de margem em tempo real
  ['prod-price','prod-cost'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', _updateMarginPreview);
  });

  // Salvar
  document.getElementById('btn-save-product')?.addEventListener('click', saveProduct);

  // Fechar
  document.getElementById('btn-close-prod-modal')?.addEventListener('click',  () => closeModal('ov-product'));
  document.getElementById('btn-cancel-prod-modal')?.addEventListener('click', () => closeModal('ov-product'));

  // Abrir para criar novo
  document.getElementById('btn-new-product')?.addEventListener('click', () => openNewProduct());
}

function _fillCategorySelect(selectId) {
  const sel = document.getElementById(selectId);
  if (!sel) return;
  const cats = CategoryRepo.getAll();
  sel.innerHTML = `<option value="">Selecione a categoria…</option>` +
    cats.map(c => `<option value="${c.id}">${Security.esc(c.icon)} ${Security.esc(c.name)}</option>`).join('');
}

export function openNewProduct() {
  _editingId = null;
  document.getElementById('prod-modal-title').textContent = 'Novo Produto';
  _clearProductForm();
  openModal('ov-product');
  document.getElementById('prod-name')?.focus();
}

export function openEditProduct(id) {
  const p = ProductRepo.getById(id);
  if (!p) { Toast.error('Produto não encontrado'); return; }
  _editingId = id;
  document.getElementById('prod-modal-title').textContent = 'Editar Produto';

  // Preenche campos
  $s('prod-name',     p.name);
  $s('prod-cod',      p.cod);
  $s('prod-price',    p.price);
  $s('prod-cost',     p.cost);
  $s('prod-stock',    p.stock);
  $s('prod-minstock', p.minStock);
  $s('prod-active',   p.active);

  // Categoria — refaz select com valor correto
  _fillCategorySelect('prod-cat');
  const sel = document.getElementById('prod-cat');
  if (sel) sel.value = p.categoryId;

  _updateMarginPreview();
  openModal('ov-product');
}

async function saveProduct() {
  const dto = {
    name:       _gv('prod-name'),
    cod:        _gv('prod-cod'),
    categoryId: _gv('prod-cat'),
    price:      _gv('prod-price'),
    cost:       _gv('prod-cost'),
    stock:      _gv('prod-stock')    || 0,
    minStock:   _gv('prod-minstock') || 0,
    active:     document.getElementById('prod-active')?.checked !== false,
  };

  try {
    if (_editingId) {
      ProductRepo.update(_editingId, dto);
      Toast.success('✅ Produto atualizado');
    } else {
      ProductRepo.create(dto);
      Toast.success('✅ Produto criado');
    }
    closeModal('ov-product');
    renderProducts();
    EventBus.emit('stock:changed');
  } catch(e) {
    if (e.name === 'ValidationError') {
      Toast.error(e.fields.join(' · '));
    } else {
      Toast.error(e.message);
    }
  }
}

async function deleteProduct(id) {
  const p = ProductRepo.getById(id);
  if (!p) return;
  const ok = await confirm(
    '🗑 Excluir produto',
    `Tem certeza que deseja excluir "${p.name}"? Esta ação não pode ser desfeita.`,
    'Excluir', true
  );
  if (!ok) return;
  try {
    ProductRepo.delete(id);
    Toast.warn(`🗑 ${p.name} removido`);
    renderProducts();
    EventBus.emit('stock:changed');
  } catch(e) { Toast.error(e.message); }
}

function _clearProductForm() {
  ['prod-name','prod-cod','prod-price','prod-cost','prod-stock','prod-minstock']
    .forEach(id => { const el = document.getElementById(id); if(el) el.value = ''; });
  _fillCategorySelect('prod-cat');
  const act = document.getElementById('prod-active');
  if (act) act.checked = true;
  document.getElementById('margin-preview').textContent = 'Margem: —';
}

function _updateMarginPreview() {
  const price  = parseFloat(_gv('prod-price')) || 0;
  const cost   = parseFloat(_gv('prod-cost'))  || 0;
  const margin = calcMargin(price, cost);
  const profit = price - cost;
  const el = document.getElementById('margin-preview');
  if (!el) return;
  if (price > 0 && cost > 0) {
    const color = margin >= 35 ? 'var(--green2)' : margin >= 20 ? 'var(--amber)' : 'var(--red2)';
    el.innerHTML = `Margem: <strong style="color:${color}">${Fmt.pct(margin)}</strong>
      &nbsp;·&nbsp; Lucro/un.: <strong>${Fmt.money(profit)}</strong>`;
  } else {
    el.textContent = 'Margem: —';
  }
}

/* ══════════════════════════════════════════════════════
   STOCK ADJUST MODAL
══════════════════════════════════════════════════════ */
let _stockProductId = null;

function _bindStockModal() {
  document.getElementById('btn-close-stock-modal')?.addEventListener('click',  () => closeModal('ov-stock'));
  document.getElementById('btn-cancel-stock-modal')?.addEventListener('click', () => closeModal('ov-stock'));
  document.getElementById('btn-save-stock')?.addEventListener('click', saveStock);

  // Stepper
  document.getElementById('stock-qty-minus')?.addEventListener('click', () => _stepQty(-1));
  document.getElementById('stock-qty-plus')?.addEventListener('click',  () => _stepQty(+1));
}

function _stepQty(delta) {
  const inp = document.getElementById('stock-qty');
  if (!inp) return;
  inp.value = Math.max(1, (parseInt(inp.value) || 0) + delta);
}

export function openStockModal(id) {
  const p = ProductRepo.getById(id);
  if (!p) return;
  _stockProductId = id;

  document.getElementById('stock-prod-name').textContent   = p.name;
  document.getElementById('stock-current').textContent     = p.stock;
  document.getElementById('stock-minstock').textContent    = p.minStock;
  document.getElementById('stock-qty').value               = 1;
  document.getElementById('stock-op').value                = 'add';
  document.getElementById('stock-reason').value            = '';

  openModal('ov-stock');
  document.getElementById('stock-qty')?.focus();
}

async function saveStock() {
  const id     = _stockProductId;
  const qty    = parseInt(document.getElementById('stock-qty')?.value) || 0;
  const op     = document.getElementById('stock-op')?.value;
  const reason = document.getElementById('stock-reason')?.value.trim() || 'ajuste manual';

  if (qty <= 0) { Toast.error('Quantidade deve ser maior que zero'); return; }

  const delta = op === 'add' ? +qty : -qty;
  try {
    const updated = ProductRepo.adjustStock(id, delta, reason);
    Toast.success(`📦 Estoque atualizado: ${updated.stock} un.`);
    closeModal('ov-stock');
    renderProducts();
    EventBus.emit('stock:changed');
  } catch(e) { Toast.error(e.message); }
}

/* ══════════════════════════════════════════════════════
   CATEGORIES PAGE
══════════════════════════════════════════════════════ */
function _bindCategoryPage() {
  document.getElementById('btn-new-category')?.addEventListener('click', () => openNewCategory());
  document.getElementById('btn-close-cat-modal')?.addEventListener('click',  () => closeModal('ov-category'));
  document.getElementById('btn-cancel-cat-modal')?.addEventListener('click', () => closeModal('ov-category'));
  document.getElementById('btn-save-category')?.addEventListener('click', saveCategory);

  // Cor selecionada visualmente
  document.getElementById('cat-color')?.addEventListener('change', e => {
    document.getElementById('cat-color-preview').style.background = e.target.value;
  });

  renderCategories();
}

export function renderCategories() {
  const cats  = CategoryRepo.getAll();
  const tbody = document.getElementById('cat-tb');
  if (!tbody) return;

  tbody.innerHTML = '';
  cats.forEach(c => {
    const prodCount = ProductRepo.getAll({ categoryId: c.id }).length;
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>
        <span style="display:inline-flex;align-items:center;gap:8px">
          <span style="font-size:20px">${Security.esc(c.icon)}</span>
          <span class="td-name">${Security.esc(c.name)}</span>
        </span>
      </td>
      <td><span class="badge badge-ghost">${prodCount} produto(s)</span></td>
      <td>
        <span style="display:inline-flex;align-items:center;gap:6px">
          <span style="width:12px;height:12px;border-radius:3px;background:${Security.esc(c.color)};display:inline-block;flex-shrink:0"></span>
          <span class="td-mono">${Security.esc(c.color)}</span>
        </span>
      </td>
      <td class="td-acts">
        <button class="btn btn-blue btn-sm" data-act="edit"   data-id="${c.id}">✏️ Editar</button>
        <button class="btn btn-red  btn-sm" data-act="delete" data-id="${c.id}" ${prodCount > 0 ? 'disabled title="Possui produtos"' : ''}>🗑</button>
      </td>`;
    tbody.appendChild(tr);
  });

  tbody.onclick = e => {
    const btn = e.target.closest('[data-act]');
    if (!btn || btn.disabled) return;
    const id  = Number(btn.dataset.id);
    if (btn.dataset.act === 'edit')   openEditCategory(id);
    if (btn.dataset.act === 'delete') deleteCategory(id);
  };
}

let _editingCatId = null;

function openNewCategory() {
  _editingCatId = null;
  document.getElementById('cat-modal-title').textContent = 'Nova Categoria';
  document.getElementById('cat-name').value  = '';
  document.getElementById('cat-icon').value  = '📦';
  document.getElementById('cat-color').value = '#808080';
  document.getElementById('cat-color-preview').style.background = '#808080';
  openModal('ov-category');
  document.getElementById('cat-name')?.focus();
}

function openEditCategory(id) {
  const c = CategoryRepo.getById(id);
  if (!c) return;
  _editingCatId = id;
  document.getElementById('cat-modal-title').textContent = 'Editar Categoria';
  document.getElementById('cat-name').value  = c.name;
  document.getElementById('cat-icon').value  = c.icon;
  document.getElementById('cat-color').value = c.color.startsWith('#') ? c.color : '#888888';
  document.getElementById('cat-color-preview').style.background = c.color;
  openModal('ov-category');
}

async function saveCategory() {
  const dto = {
    name:  document.getElementById('cat-name')?.value.trim(),
    icon:  document.getElementById('cat-icon')?.value.trim() || '📦',
    color: document.getElementById('cat-color')?.value || 'var(--tx2)',
  };
  try {
    if (_editingCatId) {
      CategoryRepo.update(_editingCatId, dto);
      Toast.success('✅ Categoria atualizada');
    } else {
      CategoryRepo.create(dto);
      Toast.success('✅ Categoria criada');
    }
    closeModal('ov-category');
    renderCategories();
    EventBus.emit('category:changed');
  } catch(e) {
    if (e.name === 'ValidationError') Toast.error(e.fields.join(' · '));
    else Toast.error(e.message);
  }
}

async function deleteCategory(id) {
  const c = CategoryRepo.getById(id);
  if (!c) return;
  const ok = await confirm(
    '🗑 Excluir categoria',
    `Excluir "${c.name}"? Não é possível remover categorias com produtos vinculados.`,
    'Excluir', true
  );
  if (!ok) return;
  try {
    CategoryRepo.delete(id);
    Toast.warn(`🗑 Categoria "${c.name}" removida`);
    renderCategories();
    EventBus.emit('category:changed');
  } catch(e) { Toast.error(e.message); }
}

/* ── Helpers ──────────────────────────────────────── */
function _gv(id) { return document.getElementById(id)?.value ?? ''; }
function $s(id, val) {
  const el = document.getElementById(id);
  if (!el) return;
  if (el.type === 'checkbox') el.checked = Boolean(val);
  else el.value = val ?? '';
}
