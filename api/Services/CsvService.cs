using AdegaSerrao.Api.Data;
using AdegaSerrao.Api.Data.Interfaces;
using AdegaSerrao.Api.Models.Entities;
using AdegaSerrao.Api.Services.Interfaces;
using Dapper;
using System.Text;

namespace AdegaSerrao.Api.Services;

public sealed class CsvService(
    IVendaRepository     vendaRepository,
    IEstoqueRepository   estoqueRepository,
    IDbConnectionFactory dbFactory) : ICsvService
{
    // BOM UTF-8 garante que o Excel abre o arquivo com acentos corretamente
    private static readonly byte[] Utf8Bom = [0xEF, 0xBB, 0xBF];

    public async Task<byte[]> VendasAsync(int? caixaId, DateTime? de, DateTime? ate)
    {
        var vendas = await vendaRepository.GetParaCsvAsync(caixaId, de, ate);
        var csv    = new StringBuilder();

        csv.AppendLine("VendaId;NumeroVenda;Data;Hora;Operador;FormaPagamento;Subtotal;Desconto;Total;Status");

        foreach (var venda in vendas)
        {
            csv.AppendLine(string.Join(";",
                venda.VendaId,
                venda.NumeroVenda,
                venda.CriadaEm.ToString("dd/MM/yyyy"),
                venda.CriadaEm.ToString("HH:mm"),
                venda.OperadorApelido,
                venda.FormaPagamento,
                venda.Subtotal.ToString("F2"),
                venda.Desconto.ToString("F2"),
                venda.Total.ToString("F2"),
                venda.Status));
        }

        return ComBom(csv);
    }

    public async Task<byte[]> EstoqueAsync()
    {
        var produtos = await BuscarProdutosParaCsvAsync();
        var csv      = new StringBuilder();

        csv.AppendLine("ProdutoId;Nome;Categoria;CodigoBarras;PrecoVenda;PrecoCusto;EstoqueAtual;EstoqueMinimo;Situacao;Ativo");

        foreach (var produto in produtos)
        {
            csv.AppendLine(string.Join(";",
                produto.ProdutoId,
                produto.Nome,
                produto.Categoria,
                produto.CodigoBarras ?? string.Empty,
                produto.PrecoVenda,
                produto.PrecoCusto,
                produto.EstoqueAtual,
                produto.EstoqueMinimo,
                produto.Situacao,
                produto.Ativo ? "Sim" : "Não"));
        }

        return ComBom(csv);
    }

    public async Task<byte[]> MovimentacoesEstoqueAsync(int? produtoId)
    {
        const int LimiteCsvLinhas = 5_000;
        var movimentacoes = await estoqueRepository.GetMovimentacoesAsync(produtoId, LimiteCsvLinhas);
        var csv           = new StringBuilder();

        csv.AppendLine("MovimentacaoId;Data;Hora;Produto;Tipo;Quantidade;EstoqueAntes;EstoqueDepois;Motivo;NotaFiscal");

        foreach (var mov in movimentacoes)
        {
            csv.AppendLine(string.Join(";",
                mov.MovimentacaoId,
                mov.CriadaEm.ToString("dd/MM/yyyy"),
                mov.CriadaEm.ToString("HH:mm"),
                mov.NomeProduto,
                mov.Tipo,
                mov.Quantidade,
                mov.EstoqueAntes,
                mov.EstoqueDepois,
                mov.Motivo    ?? string.Empty,
                mov.NotaFiscal ?? string.Empty));
        }

        return ComBom(csv);
    }

    public async Task<byte[]> MovimentacoesCaixaAsync(int caixaId)
    {
        var movimentacoes = await BuscarMovimentacoesCaixaAsync(caixaId);
        var csv           = new StringBuilder();

        csv.AppendLine("MovimentacaoId;Data;Hora;Tipo;Valor;Descricao;Operador");

        foreach (var mov in movimentacoes)
        {
            csv.AppendLine(string.Join(";",
                mov.MovimentacaoId,
                mov.CriadaEm.ToString("dd/MM/yyyy"),
                mov.CriadaEm.ToString("HH:mm"),
                mov.Tipo,
                mov.Valor.ToString("F2"),
                mov.Descricao ?? string.Empty,
                mov.Operador));
        }

        return ComBom(csv);
    }

    // Prefixar com BOM para compatibilidade com Excel
    private static byte[] ComBom(StringBuilder csv)
        => [.. Utf8Bom, .. Encoding.UTF8.GetBytes(csv.ToString())];

    private async Task<IEnumerable<ProdutoCsvRow>> BuscarProdutosParaCsvAsync()
    {
        using var connection = dbFactory.Create();
        return await connection.QueryAsync<ProdutoCsvRow>(@"
            SELECT
                p.ProdutoId,
                p.Nome,
                ISNULL(cat.Nome, '') AS Categoria,
                p.CodigoBarras,
                p.PrecoVenda,
                p.PrecoCusto,
                p.EstoqueAtual,
                p.EstoqueMinimo,
                CASE
                    WHEN p.EstoqueAtual = 0               THEN 'ZERADO'
                    WHEN p.EstoqueAtual <= p.EstoqueMinimo THEN 'CRÍTICO'
                    ELSE 'OK'
                END AS Situacao,
                p.Ativo
            FROM adega.Produtos p
            LEFT JOIN adega.Categorias cat ON cat.CategoriaId = p.CategoriaId
            ORDER BY cat.Nome, p.Nome");
    }

    private async Task<IEnumerable<MovimentacaoCaixaCsvRow>> BuscarMovimentacoesCaixaAsync(int caixaId)
    {
        using var connection = dbFactory.Create();
        return await connection.QueryAsync<MovimentacaoCaixaCsvRow>(@"
            SELECT
                m.MovimentacaoId,
                m.CriadaEm,
                m.Tipo,
                m.Valor,
                m.Descricao,
                u.Apelido AS Operador
            FROM adega.MovimentacoesCaixa m
            INNER JOIN adega.Usuarios u ON u.UsuarioId = m.UsuarioId
            WHERE m.CaixaId = @caixaId
            ORDER BY m.CriadaEm DESC",
            new { caixaId });
    }

    // Tipos concretos para as queries de CSV — evitam dynamic e casts explícitos
    private sealed record ProdutoCsvRow(
        int     ProdutoId,
        string  Nome,
        string  Categoria,
        string? CodigoBarras,
        decimal PrecoVenda,
        decimal PrecoCusto,
        int     EstoqueAtual,
        int     EstoqueMinimo,
        string  Situacao,
        bool    Ativo);

    private sealed record MovimentacaoCaixaCsvRow(
        int      MovimentacaoId,
        DateTime CriadaEm,
        string   Tipo,
        decimal  Valor,
        string?  Descricao,
        string   Operador);
}
