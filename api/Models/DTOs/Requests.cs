using System.ComponentModel.DataAnnotations;

namespace AdegaSerrao.Api.Models.DTOs;

// ── Auth ──────────────────────────────────────────────────────
public record LoginRequest(
    [Required] string Apelido,
    [Required] string Senha);

// ── Usuário ───────────────────────────────────────────────────
public record CriarUsuarioRequest(
    [Required][MaxLength(80)]  string Nome,
    [Required][MaxLength(40)]  string Apelido,
    [MaxLength(10)]            string? Emoji,
    [Required]                 string Perfil,
    [Required][MinLength(4)]   string Senha);

public record AtualizarUsuarioRequest(
    [MaxLength(80)]  string? Nome,
    [MaxLength(40)]  string? Apelido,
    [MaxLength(10)]  string? Emoji,
                     string? Perfil,
    [MinLength(4)]   string? Senha,
                     bool?   Ativo);

// ── Categoria ─────────────────────────────────────────────────
public record CriarCategoriaRequest(
    [Required][MaxLength(80)] string Nome,
    [MaxLength(10)]           string? Icone,
    [MaxLength(20)]           string? Cor);

public record AtualizarCategoriaRequest(
    [MaxLength(80)] string? Nome,
    [MaxLength(10)] string? Icone,
    [MaxLength(20)] string? Cor);

// ── Produto ───────────────────────────────────────────────────
public record CriarProdutoRequest(
    [Required][MaxLength(120)] string  Nome,
    [Required]                 int     CategoriaId,
    [MaxLength(20)]            string? CodigoBarras,
    [Required][Range(0,99999)] decimal PrecoVenda,
    [Required][Range(0,99999)] decimal PrecoCusto,
    [Range(0,99999)]           int     EstoqueInicial = 0,
    [Range(0,9999)]            int     EstoqueMinimo  = 0);

public record AtualizarProdutoRequest(
    [MaxLength(120)] string?  Nome,
                     int?     CategoriaId,
    [MaxLength(20)]  string?  CodigoBarras,
    [Range(0,99999)] decimal? PrecoVenda,
    [Range(0,99999)] decimal? PrecoCusto,
    [Range(0,9999)]  int?     EstoqueMinimo,
                     bool?    Ativo);

// ── Caixa ─────────────────────────────────────────────────────
public record AbrirCaixaRequest(
    [Required]                        string  NumeroCaixa,
    [Required][Range(0,99999)]        decimal FundoTroco);

public record FecharCaixaRequest(
    [Required] decimal SaldoFisico,
               string? Observacao);

public record MovimentarCaixaRequest(
    [Required]                         string  Tipo,
    [Required][Range(0.01,99999)]      decimal Valor,
    [MaxLength(200)]                   string? Descricao);

// ── Venda ─────────────────────────────────────────────────────
public record FinalizarVendaRequest(
    [Required]              int     FormaPagamentoId,
    [Required]              decimal Subtotal,
                            decimal Desconto,
                            string? TipoDesconto,
    [Required]              decimal Total,
    [Required]              decimal ValorRecebido,
                            decimal Troco,
    [Required] List<VendaItemRequest> Itens,
                            string? Observacao);

public record VendaItemRequest(
    [Required]                   int     ProdutoId,
    [Required]                   string  Nome,
                                 string? CodigoBarras,
    [Required][Range(1,9999)]    int     Qtd,
    [Required]                   decimal PrecoUnit,
    [Required]                   decimal PrecoCusto,
                                 decimal Desconto,
    [Required]                   decimal Total);

// ── Estoque ───────────────────────────────────────────────────
public record EntradaEstoqueRequest(
    [Required]              int     ProdutoId,
    [Required][Range(1,99999)] int  Quantidade,
                            decimal? PrecoCusto,
    [MaxLength(60)]         string? NotaFiscal,
    [MaxLength(200)]        string? Motivo);

public record AjusteEstoqueRequest(
    [Required]              int     ProdutoId,
    [Required]              string  Tipo,
    [Required][Range(0,99999)] int  Quantidade,
    [MaxLength(200)]        string? Motivo);
