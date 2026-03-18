using AdegaSerrao.Api.Data.Interfaces;
using AdegaSerrao.Api.Models.Entities;
using Dapper;

namespace AdegaSerrao.Api.Data.Repositories;

public sealed class CaixaRepository(IDbConnectionFactory db) : ICaixaRepository
{
    public async Task<Caixa?> GetByIdAsync(int id)
    {
        using var c = db.Create();
        return await c.QueryFirstOrDefaultAsync<Caixa>(
            "SELECT * FROM adega.Caixas WHERE CaixaId = @id", new { id });
    }

    public async Task<Caixa?> GetAbertoAsync(int usuarioId)
    {
        using var c = db.Create();
        return await c.QueryFirstOrDefaultAsync<Caixa>(
            "SELECT * FROM adega.Caixas WHERE UsuarioId = @usuarioId AND Status = 'aberto'",
            new { usuarioId });
    }

    public async Task<int> AbrirAsync(int usuarioId, string numeroCaixa, decimal fundoTroco)
    {
        using var c = db.Create();
        return await c.QuerySingleAsync<int>(@"
            INSERT INTO adega.Caixas (UsuarioId, NumeroCaixa, FundoTroco, SaldoFisico, Status, AberturaEm)
            OUTPUT INSERTED.CaixaId
            VALUES (@usuarioId, @numeroCaixa, @fundoTroco, @fundoTroco, 'aberto', GETDATE())",
            new { usuarioId, numeroCaixa, fundoTroco });
    }

    public async Task FecharAsync(int caixaId, decimal saldoFisico, string? observacao)
    {
        using var c = db.Create();
        await c.ExecuteAsync(@"
            UPDATE adega.Caixas
            SET Status = 'fechado', SaldoFisico = @saldoFisico,
                FechamentoEm = GETDATE(), Observacao = @observacao
            WHERE CaixaId = @caixaId",
            new { caixaId, saldoFisico, observacao });
    }

    public async Task MovimentarAsync(int caixaId, int usuarioId, string tipo, decimal valor, string? descricao)
    {
        using var c = db.Create();
        await c.ExecuteAsync(@"
            INSERT INTO adega.MovimentacoesCaixa (CaixaId, UsuarioId, Tipo, Valor, Descricao, CriadaEm)
            VALUES (@caixaId, @usuarioId, @tipo, @valor, @descricao, GETDATE())",
            new { caixaId, usuarioId, tipo, valor, descricao });
    }

    public async Task<IEnumerable<MovimentacaoCaixa>> GetMovimentacoesAsync(int caixaId)
    {
        using var c = db.Create();
        return await c.QueryAsync<MovimentacaoCaixa>(@"
            SELECT m.*, u.Apelido AS UsuarioApelido
            FROM adega.MovimentacoesCaixa m
            INNER JOIN adega.Usuarios u ON u.UsuarioId = m.UsuarioId
            WHERE m.CaixaId = @caixaId
            ORDER BY m.CriadaEm DESC",
            new { caixaId });
    }
}
