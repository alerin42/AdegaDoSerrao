using AdegaSerrao.Api.Data.Interfaces;
using AdegaSerrao.Api.Models.Entities;
using Dapper;

namespace AdegaSerrao.Api.Data.Repositories;

public sealed class EstoqueRepository(IDbConnectionFactory db) : IEstoqueRepository
{
    public async Task EntradaAsync(
        int usuarioId, int produtoId, int quantidade,
        decimal? precoCusto, string? notaFiscal, string? motivo)
    {
        using var c = db.Create();
        c.Open();
        using var tx = c.BeginTransaction();
        try
        {
            var antes = await c.QuerySingleAsync<int>(
                "SELECT EstoqueAtual FROM adega.Produtos WHERE ProdutoId = @produtoId",
                new { produtoId }, tx);

            await c.ExecuteAsync(
                "UPDATE adega.Produtos SET EstoqueAtual = EstoqueAtual + @quantidade WHERE ProdutoId = @produtoId",
                new { quantidade, produtoId }, tx);

            await c.ExecuteAsync(@"
                INSERT INTO adega.MovimentacoesEstoque
                    (ProdutoId, UsuarioId, Tipo, Quantidade,
                     EstoqueAntes, EstoqueDepois, Motivo, NotaFiscal, PrecoCusto, CriadaEm)
                VALUES (@produtoId, @usuarioId, 'entrada', @quantidade,
                        @antes, @depois, @motivo, @notaFiscal, @precoCusto, GETDATE())",
                new
                {
                    produtoId, usuarioId, quantidade,
                    antes, depois = antes + quantidade,
                    motivo, notaFiscal, precoCusto
                }, tx);

            tx.Commit();
        }
        catch { tx.Rollback(); throw; }
    }

    public async Task AjusteAsync(
        int usuarioId, int produtoId, string tipo, int quantidade, string? motivo)
    {
        using var c = db.Create();
        c.Open();
        using var tx = c.BeginTransaction();
        try
        {
            var antes = await c.QuerySingleAsync<int>(
                "SELECT EstoqueAtual FROM adega.Produtos WHERE ProdutoId = @produtoId",
                new { produtoId }, tx);

            // Ajuste e inventário: seta o estoque para a quantidade informada
            // Perda: subtrai
            int depois;
            if (tipo == "ajuste" || tipo == "inventario")
            {
                depois = quantidade;
                await c.ExecuteAsync(
                    "UPDATE adega.Produtos SET EstoqueAtual = @quantidade WHERE ProdutoId = @produtoId",
                    new { quantidade, produtoId }, tx);
            }
            else // perda
            {
                depois = Math.Max(0, antes - quantidade);
                await c.ExecuteAsync(
                    "UPDATE adega.Produtos SET EstoqueAtual = @depois WHERE ProdutoId = @produtoId",
                    new { depois, produtoId }, tx);
            }

            await c.ExecuteAsync(@"
                INSERT INTO adega.MovimentacoesEstoque
                    (ProdutoId, UsuarioId, Tipo, Quantidade,
                     EstoqueAntes, EstoqueDepois, Motivo, CriadaEm)
                VALUES (@produtoId, @usuarioId, @tipo, @quantidade,
                        @antes, @depois, @motivo, GETDATE())",
                new { produtoId, usuarioId, tipo, quantidade, antes, depois, motivo }, tx);

            tx.Commit();
        }
        catch { tx.Rollback(); throw; }
    }

    public async Task<IEnumerable<MovimentacaoEstoque>> GetMovimentacoesAsync(int? produtoId, int top)
    {
        using var c = db.Create();
        return await c.QueryAsync<MovimentacaoEstoque>(@"
            SELECT TOP (@top) m.*, p.Nome AS NomeProduto
            FROM adega.MovimentacoesEstoque m
            INNER JOIN adega.Produtos p ON p.ProdutoId = m.ProdutoId
            WHERE (@produtoId IS NULL OR m.ProdutoId = @produtoId)
            ORDER BY m.CriadaEm DESC",
            new { top, produtoId });
    }
}
