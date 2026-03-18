using AdegaSerrao.Api.Data.Interfaces;
using AdegaSerrao.Api.Models.Entities;
using Dapper;

namespace AdegaSerrao.Api.Data.Repositories;

public sealed class FormaPagamentoRepository(IDbConnectionFactory db) : IFormaPagamentoRepository
{
    public async Task<IEnumerable<FormaPagamento>> GetAllAsync()
    {
        using var c = db.Create();
        return await c.QueryAsync<FormaPagamento>(
            "SELECT * FROM adega.FormasPagamento WHERE Ativo = 1 ORDER BY Descricao");
    }

    public async Task<FormaPagamento?> GetByIdAsync(int id)
    {
        using var c = db.Create();
        return await c.QueryFirstOrDefaultAsync<FormaPagamento>(
            "SELECT * FROM adega.FormasPagamento WHERE FormaPagamentoId = @id", new { id });
    }

    public async Task<FormaPagamento?> GetByCodigoAsync(string codigo)
    {
        using var c = db.Create();
        return await c.QueryFirstOrDefaultAsync<FormaPagamento>(
            "SELECT * FROM adega.FormasPagamento WHERE Codigo = @codigo AND Ativo = 1",
            new { codigo });
    }
}
