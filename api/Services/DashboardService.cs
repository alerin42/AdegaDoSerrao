using AdegaSerrao.Api.Data;
using AdegaSerrao.Api.Data.Interfaces;
using AdegaSerrao.Api.Domain;
using AdegaSerrao.Api.Models.DTOs;
using AdegaSerrao.Api.Services.Interfaces;
using Dapper;

namespace AdegaSerrao.Api.Services;

public sealed class DashboardService(IDbConnectionFactory dbFactory) : IDashboardService
{
    private const string SqlVendasPorDia = @"
        SELECT DATENAME(WEEKDAY, v.CriadaEm)                    AS DiaSemana,
               CONVERT(varchar, CAST(v.CriadaEm AS DATE), 103)  AS Data,
               SUM(v.Total) AS Total,
               COUNT(*)     AS Qtd
        FROM adega.Vendas v
        WHERE v.Status = 'concluida'
          AND {0}
        GROUP BY CAST(v.CriadaEm AS DATE), DATENAME(WEEKDAY, v.CriadaEm)
        ORDER BY CAST(v.CriadaEm AS DATE)";

    public async Task<DashboardDiario> GetDiarioAsync(int caixaId)
    {
        using var connection = dbFactory.Create();

        var vendasDoDia = (await connection.QueryAsync<dynamic>(@"
            SELECT v.Total, v.Status, v.CriadaEm
            FROM adega.Vendas v
            WHERE v.CaixaId = @caixaId
              AND CAST(v.CriadaEm AS DATE) = CAST(GETDATE() AS DATE)",
            new { caixaId })).ToList();

        var concluidas  = vendasDoDia.Where(v => v.Status == StatusVenda.Concluida).ToList();
        decimal total   = concluidas.Sum(v => (decimal)v.Total);
        int     qtd     = concluidas.Count;

        var caixa = await connection.QueryFirstOrDefaultAsync<dynamic>(
            "SELECT SaldoFisico FROM adega.Caixas WHERE CaixaId = @caixaId",
            new { caixaId });

        var vendasPorHora = concluidas
            .GroupBy(v => ((DateTime)v.CriadaEm).Hour)
            .Select(g => new VendasPorHora($"{g.Key:D2}h", g.Sum(v => (decimal)v.Total), g.Count()))
            .OrderBy(h => h.Hora);

        var topProdutos = await connection.QueryAsync<TopProduto>(@"
            SELECT TOP 5
                vi.NomeProduto AS Nome,
                SUM(vi.Quantidade) AS Quantidade,
                SUM(vi.Total)      AS Total
            FROM adega.VendaItens vi
            INNER JOIN adega.Vendas v ON v.VendaId = vi.VendaId
            WHERE v.CaixaId = @caixaId
              AND v.Status  = 'concluida'
              AND CAST(v.CriadaEm AS DATE) = CAST(GETDATE() AS DATE)
            GROUP BY vi.NomeProduto
            ORDER BY Total DESC",
            new { caixaId });

        var estoquesCriticos = await connection.QueryAsync<EstoqueCritico>(@"
            SELECT p.ProdutoId, p.Nome, p.EstoqueAtual, p.EstoqueMinimo,
                   CASE WHEN p.EstoqueAtual = 0 THEN 'zerado' ELSE 'critico' END AS Status
            FROM adega.Produtos p
            WHERE p.Ativo = 1 AND p.EstoqueAtual <= p.EstoqueMinimo
            ORDER BY p.EstoqueAtual ASC");

        return new DashboardDiario(
            TotalVendas:      total,
            NumeroTransacoes: qtd,
            TicketMedio:      CalcularTicketMedio(total, qtd),
            SaldoCaixa:       caixa?.SaldoFisico ?? 0,
            VendasHora:       vendasPorHora,
            TopProdutos:      topProdutos,
            Criticos:         estoquesCriticos);
    }

    public async Task<DashboardSemanal> GetSemanalAsync()
    {
        using var connection = dbFactory.Create();

        var sql  = string.Format(SqlVendasPorDia, "v.CriadaEm >= DATEADD(day, -6, CAST(GETDATE() AS DATE))");
        var dias = (await connection.QueryAsync<VendasPorDia>(sql)).ToList();

        decimal total = dias.Sum(d => d.Total);
        int     qtd   = dias.Sum(d => d.Qtd);

        return new DashboardSemanal(
            TotalVendas:      total,
            NumeroTransacoes: qtd,
            TicketMedio:      CalcularTicketMedio(total, qtd),
            VendasDia:        dias);
    }

    public async Task<DashboardMensal> GetMensalAsync(int ano, int mes)
    {
        using var connection = dbFactory.Create();

        var sql  = string.Format(SqlVendasPorDia, "YEAR(v.CriadaEm) = @ano AND MONTH(v.CriadaEm) = @mes");
        var dias = (await connection.QueryAsync<VendasPorDia>(sql, new { ano, mes })).ToList();

        decimal total = dias.Sum(d => d.Total);
        int     qtd   = dias.Sum(d => d.Qtd);

        return new DashboardMensal(
            TotalVendas:      total,
            NumeroTransacoes: qtd,
            TicketMedio:      CalcularTicketMedio(total, qtd),
            VendasDia:        dias);
    }

    // Evita divisão por zero sem espalhar o ternário por todo o service
    private static decimal CalcularTicketMedio(decimal total, int qtdTransacoes)
        => qtdTransacoes > 0 ? total / qtdTransacoes : 0;
}
