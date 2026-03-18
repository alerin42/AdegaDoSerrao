/**
 * ADEGA DO SERRÃO — Database / API Layer
 * Pattern: Repository Pattern — interface idêntica ao mock anterior,
 * implementação agora usa fetch() contra a API .NET real.
 *
 * Todos os métodos são async (retornam Promise).
 * A troca mock → API não exigiu nenhuma alteração nas Views.
 */
'use strict';

// ── Base URL da API ────────────────────────────────────────────
// Em produção com IIS + proxy reverso, /api/* é reescrito para
// http://localhost:5000/api/* automaticamente pelo web.config.
const API = '/api';

// ── Token JWT (armazenado em memória, não no localStorage) ─────
let _token = null;
export function setToken(t)  { _token = t; }
export function getToken()   { return _token; }
export function clearToken() { _token = null; }

// ── Helper de fetch autenticado ────────────────────────────────
async function api(path, opts = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (_token) headers['Authorization'] = `Bearer ${_token}`;

  const res = await fetch(`${API}${path}`, { ...opts, headers });

  if (res.status === 401) {
    clearToken();
    // Dispara evento global — o app.js vai redirecionar para login
    window.dispatchEvent(new Event('adega:unauthorized'));
    throw new Error('Sessão expirada. Faça login novamente.');
  }

  if (res.status === 204) return null; // No Content

  const body = await res.json();

  if (!res.ok) {
    // API retorna { success: false, message: "..." }
    throw new ApiError(body?.message || `Erro ${res.status}`, res.status, body);
  }

  // API retorna { success: true, data: {...} }
  return body?.data ?? body;
}

// ── Helper para download de arquivo ───────────────────────────
export async function downloadFile(path, filename) {
  const headers = {};
  if (_token) headers['Authorization'] = `Bearer ${_token}`;

  const res = await fetch(`${API}${path}`, { headers });
  if (!res.ok) throw new ApiError(`Erro ao gerar arquivo: ${res.status}`, res.status);

  const blob = await res.blob();
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ── Erros de domínio ───────────────────────────────────────────
export class ApiError extends Error {
  constructor(msg, status, body) {
    super(msg);
    this.name   = 'ApiError';
    this.status = status;
    this.body   = body;
  }
}
export class ValidationError extends Error {
  constructor(fields) { super('Validation'); this.fields = fields; this.name = 'ValidationError'; }
}
export class NotFoundError extends Error {
  constructor(msg) { super(msg); this.name = 'NotFoundError'; }
}
export class BusinessError extends Error {
  constructor(msg) { super(msg); this.name = 'BusinessError'; }
}

// ══════════════════════════════════════════════════════════════
//  AUTH REPO
// ══════════════════════════════════════════════════════════════
export const AuthRepo = {
  async login(apelido, senha) {
    // Envia senha em texto plano — protegida pelo HTTPS/TLS.
    // BCrypt.Verify() roda na API; nunca armazenamos nem logamos a senha.
    return api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ apelido, senha })
    });
    // Retorna: { token, usuario: { usuarioId, apelido, nome, perfil, emoji } }
  },

  async me() {
    return api('/auth/me');
  }
};

// ══════════════════════════════════════════════════════════════
//  CATEGORY REPO
// ══════════════════════════════════════════════════════════════
export const CategoryRepo = {
  async getAll() {
    return api('/categorias');
  },

  async getById(id) {
    return api(`/categorias/${id}`);
  },

  async create(dto) {
    return api('/categorias', {
      method: 'POST',
      body: JSON.stringify({
        nome:  dto.name,
        icone: dto.icon ?? '📦',
        cor:   dto.color ?? null
      })
    });
  },

  async update(id, dto) {
    return api(`/categorias/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        nome:  dto.name,
        icone: dto.icon,
        cor:   dto.color
      })
    });
  },

  async delete(id) {
    return api(`/categorias/${id}`, { method: 'DELETE' });
  }
};

// ══════════════════════════════════════════════════════════════
//  PRODUCT REPO
// ══════════════════════════════════════════════════════════════
export const ProductRepo = {
  async getAll({ categoryId = null, onlyActive = false, search = '' } = {}) {
    const qs = new URLSearchParams();
    if (categoryId)        qs.set('categoriaId',  categoryId);
    if (onlyActive)        qs.set('apenasAtivos',  'true');
    if (search?.trim())    qs.set('q',             search.trim());
    const path = search?.trim() ? '/produtos/search' : '/produtos';
    return api(`${path}?${qs}`);
  },

  async getById(id) {
    return api(`/produtos/${id}`);
  },

  async getByBarcode(cod) {
    return api(`/produtos/barcode/${encodeURIComponent(cod)}`);
  },

  async getLowStock() {
    return api('/produtos/estoque-critico');
  },

  async create(dto) {
    return api('/produtos', {
      method: 'POST',
      body: JSON.stringify({
        nome:            dto.name,
        categoriaId:     Number(dto.categoryId),
        codigoBarras:    dto.cod,
        precoVenda:      Number(dto.price),
        precoCusto:      Number(dto.cost),
        estoqueInicial:  Number(dto.stock  ?? 0),
        estoqueMinimo:   Number(dto.minStock ?? 0),
      })
    });
  },

  async update(id, dto) {
    return api(`/produtos/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        nome:          dto.name,
        categoriaId:   dto.categoryId != null ? Number(dto.categoryId) : undefined,
        codigoBarras:  dto.cod,
        precoVenda:    dto.price  != null ? Number(dto.price)  : undefined,
        precoCusto:    dto.cost   != null ? Number(dto.cost)   : undefined,
        estoqueMinimo: dto.minStock != null ? Number(dto.minStock) : undefined,
        ativo:         dto.active,
      })
    });
  },

  async adjustStock(id, qty, reason = 'ajuste manual') {
    if (qty > 0) {
      return api('/estoque/entrada', {
        method: 'POST',
        body: JSON.stringify({ produtoId: id, quantidade: qty, motivo: reason })
      });
    } else {
      return api('/estoque/ajuste', {
        method: 'POST',
        body: JSON.stringify({
          produtoId:  id,
          tipo:       'ajuste',
          quantidade: Math.abs(qty),
          motivo:     reason
        })
      });
    }
  },

  async delete(id) {
    // API não tem DELETE físico — usa desativação (soft delete)
    return api(`/produtos/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ ativo: false })
    });
  }
};

// ══════════════════════════════════════════════════════════════
//  USER REPO
// ══════════════════════════════════════════════════════════════
export const UserRepo = {
  async getAll()    { return api('/usuarios'); },
  async getById(id) { return api(`/usuarios/${id}`); },

  async create(dto) {
    return api('/usuarios', {
      method: 'POST',
      body: JSON.stringify({
        nome:     dto.name,
        apelido:  dto.name,          // apelido = nome por padrão
        emoji:    dto.emoji ?? '👤',
        perfil:   dto.role,
        senha:    dto.senha,
      })
    });
  },

  async update(id, dto) {
    return api(`/usuarios/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        nome:    dto.name,
        apelido: dto.name,
        emoji:   dto.emoji,
        perfil:  dto.role,
        senha:    dto.senha,
      })
    });
  },

  async delete(id) {
    return api(`/usuarios/${id}`, { method: 'DELETE' });
  }
};

// ══════════════════════════════════════════════════════════════
//  CAIXA REPO
// ══════════════════════════════════════════════════════════════
export const CaixaRepo = {
  async abrir(numeroCaixa, fundoTroco) {
    return api('/caixa/abrir', {
      method: 'POST',
      body: JSON.stringify({ numeroCaixa, fundoTroco })
    });
  },

  async getAberto() {
    return api('/caixa/aberto');
  },

  async fechar(caixaId, saldoFisico, observacao = '') {
    return api(`/caixa/${caixaId}/fechar`, {
      method: 'POST',
      body: JSON.stringify({ saldoFisico, observacao })
    });
  },

  async movimentar(caixaId, tipo, valor, descricao = '') {
    return api(`/caixa/${caixaId}/movimentar`, {
      method: 'POST',
      body: JSON.stringify({ tipo, valor, descricao })
    });
  },

  async getMovimentacoes(caixaId) {
    return api(`/caixa/${caixaId}/movimentacoes`);
  }
};

// ══════════════════════════════════════════════════════════════
//  SALE REPO
// ══════════════════════════════════════════════════════════════
export const SaleRepo = {
  async finalizar(caixaId, dto) {
    // Busca formaPagamentoId pelo código (dinheiro, pix, credito, debito)
    const formas = await FormaPagamentoRepo.getAll();
    const forma  = formas.find(f =>
      f.codigo?.toLowerCase() === dto.payMethod?.toLowerCase()
    );
    if (!forma) throw new BusinessError(`Forma de pagamento "${dto.payMethod}" não encontrada`);

    return api(`/vendas/finalizar?caixaId=${caixaId}`, {
      method: 'POST',
      body: JSON.stringify({
        formaPagamentoId: forma.formaPagamentoId,
        subtotal:         dto.subtotal,
        desconto:         dto.discount,
        tipoDesconto:     dto.discType === '%' ? 'P' : 'V',
        total:            dto.total,
        valorRecebido:    dto.received,
        troco:            dto.change,
        observacao:       dto.observacao ?? null,
        itens: dto.items.map(i => ({
          produtoId:    i.productId,
          nome:         i.name,
          codigoBarras: i.cod,
          qtd:          i.qty,
          precoUnit:    i.price,
          precoCusto:   i.cost ?? 0,
          desconto:     0,
          total:        i.total
        }))
      })
    });
  },

  async cancelar(vendaId) {
    return api(`/vendas/${vendaId}/cancelar`, { method: 'POST' });
  },

  async getById(id) {
    return api(`/vendas/${id}`);
  },

  async getByCaixa(caixaId) {
    return api(`/vendas/caixa/${caixaId}`);
  }
};

// ══════════════════════════════════════════════════════════════
//  FORMAS DE PAGAMENTO REPO
// ══════════════════════════════════════════════════════════════
export const FormaPagamentoRepo = {
  _cache: null,
  async getAll() {
    if (!this._cache) this._cache = await api('/formas-pagamento');
    return this._cache;
  }
};

// ══════════════════════════════════════════════════════════════
//  ESTOQUE REPO
// ══════════════════════════════════════════════════════════════
export const EstoqueRepo = {
  async entrada(produtoId, quantidade, motivo = '', precoCusto = null, notaFiscal = null) {
    return api('/estoque/entrada', {
      method: 'POST',
      body: JSON.stringify({ produtoId, quantidade, motivo, precoCusto, notaFiscal })
    });
  },

  async ajuste(produtoId, tipo, quantidade, motivo = '') {
    return api('/estoque/ajuste', {
      method: 'POST',
      body: JSON.stringify({ produtoId, tipo, quantidade, motivo })
    });
  },

  async getMovimentacoes(produtoId = null, top = 50) {
    const qs = new URLSearchParams({ top });
    if (produtoId) qs.set('produtoId', produtoId);
    return api(`/estoque/movimentacoes?${qs}`);
  }
};

// ══════════════════════════════════════════════════════════════
//  DASHBOARD REPO
// ══════════════════════════════════════════════════════════════
export const DashboardRepo = {
  async diario(caixaId) { return api(`/dashboard/diario/${caixaId}`); },
  async semanal()       { return api('/dashboard/semanal'); },
  async mensal(ano, mes) {
    const qs = new URLSearchParams();
    if (ano) qs.set('ano', ano);
    if (mes) qs.set('mes', mes);
    return api(`/dashboard/mensal?${qs}`);
  }
};

// ══════════════════════════════════════════════════════════════
//  RELATÓRIOS / CSV
// ══════════════════════════════════════════════════════════════
export const RelatorioRepo = {
  async csvVendas(caixaId = null, dataInicio = null, dataFim = null) {
    const qs = new URLSearchParams();
    if (caixaId)    qs.set('caixaId',    caixaId);
    if (dataInicio) qs.set('dataInicio', dataInicio);
    if (dataFim)    qs.set('dataFim',    dataFim);
    await downloadFile(`/relatorios/csv/vendas?${qs}`,
      `vendas_${_today()}.csv`);
  },

  async csvItensVendidos(dataInicio = null, dataFim = null) {
    const qs = new URLSearchParams();
    if (dataInicio) qs.set('dataInicio', dataInicio);
    if (dataFim)    qs.set('dataFim',    dataFim);
    await downloadFile(`/relatorios/csv/itens-vendidos?${qs}`,
      `itens_vendidos_${_today()}.csv`);
  },

  async csvEstoque() {
    await downloadFile('/relatorios/csv/estoque',
      `estoque_${_today()}.csv`);
  },

  async csvMovEstoque(produtoId = null) {
    const qs = produtoId ? `?produtoId=${produtoId}` : '';
    await downloadFile(`/relatorios/csv/movimentacoes-estoque${qs}`,
      `mov_estoque_${_today()}.csv`);
  },

  async csvMovCaixa(caixaId) {
    await downloadFile(`/relatorios/csv/movimentacoes-caixa/${caixaId}`,
      `mov_caixa_${caixaId}_${_today()}.csv`);
  }
};

function _today() {
  return new Date().toISOString().slice(0, 10).replace(/-/g, '');
}
