using AdegaSerrao.Api.Data.Interfaces;
using AdegaSerrao.Api.Domain;
using AdegaSerrao.Api.Models.DTOs;
using AdegaSerrao.Api.Models.Entities;
using Dapper;
using System.Data;

namespace AdegaSerrao.Api.Data.Repositories;

public sealed class VendaRepository(IDbConnectionFactory dbFactory) : IVendaRepository
{
    // Reutilizado em todos os métodos de busca — evita repetir os JOINs
    private const string SqlBaseSelect = @"
        SELECT v.*,
               fp.Descricao AS FormaPagamento,
               u.Apelido    AS OperadorApelido
        FROM adega.Vendas v
        INNER JOIN adega.FormasPagamento fp ON fp.FormaPagamentoId = v.FormaPagamentoId
        INNER JOIN adega.Usuarios        u  ON u.UsuarioId         = v.UsuarioId";

    public async Task<Venda?> GetByIdAsync(int id)
    {
        using var connection = dbFactory.Create();

        var venda = await connection.QueryFirstOrDefaultAsync<Venda>(
            SqlBaseSelect + " WHERE v.VendaId = @id", new { id });

        if (venda is not null)
            venda.Itens = await CarregarItensAsync(connection, id);

        return venda;
    }

    public async Task<IEnumerable<Venda>> GetByCaixaAsync(int caixaId)
    {
        using var connection = dbFactory.Create();
        return await connection.QueryAsync<Venda>(
            SqlBaseSelect + " WHERE v.CaixaId = @caixaId ORDER BY v.CriadaEm DESC",
            new { caixaId });
    }

    public async Task<IEnumerable<Venda>> GetByPeriodoAsync(DateTime de, DateTime ate)
    {
        using var connection = dbFactory.Create();
        return await connection.QueryAsync<Venda>(
            SqlBaseSelect + @" WHERE v.Status = 'concluida'
                               AND v.CriadaEm BETWEEN @de AND @ate
                               ORDER BY v.CriadaEm DESC",
            new { de, ate });
    }

    public async Task<IEnumerable<Venda>> GetParaCsvAsync(int? caixaId, DateTime? de, DateTime? ate)
    {
        using var connection = dbFactory.Create();
        return await connection.QueryAsync<Venda>(
            SqlBaseSelect + @"
                WHERE (@CaixaId IS NULL OR v.CaixaId    = @CaixaId)
                  AND (@De      IS NULL OR v.CriadaEm  >= @De)
                  AND (@Ate     IS NULL OR v.CriadaEm  <= DATEADD(day, 1, @Ate))
                ORDER BY v.CriadaEm DESC",
            new { CaixaId = caixaId, De = de, Ate = ate });
    }

    public async Task<int> FinalizarAsync(
        int caixaId, int usuarioId, FinalizarVendaRequest req, int formaPagamentoId)
    {
        using var connection  = dbFactory.Create();
        connection.Open();
        using var transaction = connection.BeginTransaction();
        try
        {
            var numeroVenda = await ObterProximoNumeroVendaAsync(connection, transaction, caixaId);
            var tipoDesconto = TipoDesconto.Parse(req.TipoDesconto);

            var vendaId = await InserirVendaAsync(
                connection, transaction, caixaId, usuarioId,
                formaPagamentoId, numeroVenda, tipoDesconto, req);

            await InserirItensEAbaterEstoqueAsync(connection, transaction, vendaId, req.Itens);
            await RegistrarMovimentacaoCaixaAsync(connection, transaction, caixaId, usuarioId, vendaId, numeroVenda, req.Total);

            transaction.Commit();
            return vendaId;
        }
        catch
        {
            transaction.Rollback();
            throw;
        }
    }

    public async Task CancelarAsync(int vendaId)
    {
        using var connection  = dbFactory.Create();
        connection.Open();
        using var transaction = connection.BeginTransaction();
        try
        {
            var itens = await CarregarItensAsync(connection, vendaId, transaction);
            await EstornarEstoqueAsync(connection, transaction, itens);
            await MarcarVendaComoCanceladaAsync(connection, transaction, vendaId);

            transaction.Commit();
        }
        catch
        {
            transaction.Rollback();
            throw;
        }
    }

    // ── Helpers privados ──────────────────────────────────────

    private static async Task<List<VendaItem>> CarregarItensAsync(
        IDbConnection connection, int vendaId, IDbTransaction? transaction = null)
    {
        var itens = await connection.QueryAsync<VendaItem>(
            "SELECT * FROM adega.VendaItens WHERE VendaId = @vendaId",
            new { vendaId }, transaction);
        return itens.ToList();
    }

    private static async Task<int> ObterProximoNumeroVendaAsync(
        IDbConnection connection, IDbTransaction transaction, int caixaId)
        => await connection.QuerySingleAsync<int>(
            "SELECT ISNULL(MAX(NumeroVenda), 0) + 1 FROM adega.Vendas WHERE CaixaId = @caixaId",
            new { caixaId }, transaction);

    private static async Task<int> InserirVendaAsync(
        IDbConnection connection, IDbTransaction transaction,
        int caixaId, int usuarioId, int formaPagamentoId,
        int numeroVenda, char tipoDesconto, FinalizarVendaRequest req)
        => await connection.QuerySingleAsync<int>(@"
            INSERT INTO adega.Vendas
                (CaixaId, UsuarioId, FormaPagamentoId, NumeroVenda,
                 Subtotal, Desconto, TipoDesconto, Total,
                 ValorRecebido, Troco, Status, Observacao, CriadaEm)
            OUTPUT INSERTED.VendaId
            VALUES (@CaixaId, @UsuarioId, @FormaPagamentoId, @NumeroVenda,
                    @Subtotal, @Desconto, @TipoDesconto, @Total,
                    @ValorRecebido, @Troco, 'concluida', @Observacao, GETDATE())",
            new
            {
                CaixaId = caixaId, UsuarioId = usuarioId,
                FormaPagamentoId = formaPagamentoId,
                NumeroVenda      = numeroVenda,
                req.Subtotal, req.Desconto,
                TipoDesconto = tipoDesconto,
                req.Total, req.ValorRecebido, req.Troco, req.Observacao
            }, transaction);

    private static async Task InserirItensEAbaterEstoqueAsync(
        IDbConnection connection, IDbTransaction transaction,
        int vendaId, IEnumerable<VendaItemRequest> itens)
    {
        foreach (var item in itens)
        {
            await connection.ExecuteAsync(@"
                INSERT INTO adega.VendaItens
                    (VendaId, ProdutoId, NomeProduto, CodigoBarras,
                     Quantidade, PrecoUnitario, PrecoCusto, Desconto, Total)
                VALUES (@VendaId, @ProdutoId, @Nome, @CodigoBarras,
                        @Qtd, @PrecoUnit, @PrecoCusto, @Desconto, @Total)",
                new
                {
                    VendaId = vendaId,
                    item.ProdutoId, item.Nome, item.CodigoBarras,
                    item.Qtd, item.PrecoUnit, item.PrecoCusto, item.Desconto, item.Total
                }, transaction);

            await connection.ExecuteAsync(@"
                UPDATE adega.Produtos
                SET EstoqueAtual = EstoqueAtual - @quantidade
                WHERE ProdutoId = @produtoId",
                new { quantidade = item.Qtd, produtoId = item.ProdutoId }, transaction);
        }
    }

    private static Task RegistrarMovimentacaoCaixaAsync(
        IDbConnection connection, IDbTransaction transaction,
        int caixaId, int usuarioId, int vendaId, int numeroVenda, decimal total)
        => connection.ExecuteAsync(@"
            INSERT INTO adega.MovimentacoesCaixa
                (CaixaId, UsuarioId, Tipo, Valor, Descricao, VendaId, CriadaEm)
            VALUES (@caixaId, @usuarioId, 'venda', @total, @descricao, @vendaId, GETDATE())",
            new { caixaId, usuarioId, total, descricao = $"Venda #{numeroVenda}", vendaId },
            transaction);

    private static async Task EstornarEstoqueAsync(
        IDbConnection connection, IDbTransaction transaction, IEnumerable<VendaItem> itens)
    {
        foreach (var item in itens)
        {
            await connection.ExecuteAsync(@"
                UPDATE adega.Produtos
                SET EstoqueAtual = EstoqueAtual + @quantidade
                WHERE ProdutoId = @produtoId",
                new { quantidade = item.Quantidade, produtoId = item.ProdutoId }, transaction);
        }
    }

    private static Task MarcarVendaComoCanceladaAsync(
        IDbConnection connection, IDbTransaction transaction, int vendaId)
        => connection.ExecuteAsync(
            "UPDATE adega.Vendas SET Status = 'cancelada' WHERE VendaId = @vendaId",
            new { vendaId }, transaction);
}
