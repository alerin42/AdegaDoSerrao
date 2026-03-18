using AdegaSerrao.Api.Data.Interfaces;
using AdegaSerrao.Api.Models.Entities;
using Dapper;

namespace AdegaSerrao.Api.Data.Repositories;

public sealed class ProdutoRepository(IDbConnectionFactory db) : IProdutoRepository
{
    private const string BaseSelect = @"
        SELECT p.*, c.Nome AS CategoriaNome
        FROM adega.Produtos p
        LEFT JOIN adega.Categorias c ON c.CategoriaId = p.CategoriaId";

    public async Task<IEnumerable<Produto>> GetAllAsync(int? categoriaId, bool apenasAtivos)
    {
        using var c = db.Create();
        var sql = BaseSelect + " WHERE 1=1";
        if (categoriaId.HasValue) sql += " AND p.CategoriaId = @categoriaId";
        if (apenasAtivos)         sql += " AND p.Ativo = 1";
        sql += " ORDER BY p.Nome";
        return await c.QueryAsync<Produto>(sql, new { categoriaId });
    }

    public async Task<Produto?> GetByIdAsync(int id)
    {
        using var c = db.Create();
        return await c.QueryFirstOrDefaultAsync<Produto>(
            BaseSelect + " WHERE p.ProdutoId = @id", new { id });
    }

    public async Task<Produto?> GetByCodigoBarrasAsync(string codigo)
    {
        using var c = db.Create();
        return await c.QueryFirstOrDefaultAsync<Produto>(
            BaseSelect + " WHERE p.CodigoBarras = @codigo AND p.Ativo = 1", new { codigo });
    }

    public async Task<IEnumerable<Produto>> SearchAsync(string termo)
    {
        using var c = db.Create();
        return await c.QueryAsync<Produto>(
            BaseSelect + @" WHERE p.Ativo = 1
            AND (p.Nome LIKE @like OR p.CodigoBarras LIKE @like)
            ORDER BY p.Nome",
            new { like = $"%{termo}%" });
    }

    public async Task<IEnumerable<Produto>> GetEstoqueCriticoAsync()
    {
        using var c = db.Create();
        return await c.QueryAsync<Produto>(
            BaseSelect + @" WHERE p.Ativo = 1
            AND p.EstoqueAtual <= p.EstoqueMinimo
            ORDER BY p.EstoqueAtual ASC");
    }

    public async Task<int> CreateAsync(Produto p, int estoqueInicial)
    {
        using var c = db.Create();
        var id = await c.QuerySingleAsync<int>(@"
            INSERT INTO adega.Produtos
                (Nome, CategoriaId, CodigoBarras, PrecoVenda, PrecoCusto,
                 EstoqueAtual, EstoqueMinimo, Ativo, CriadoEm)
            OUTPUT INSERTED.ProdutoId
            VALUES (@Nome, @CategoriaId, @CodigoBarras, @PrecoVenda, @PrecoCusto,
                    @EstoqueAtual, @EstoqueMinimo, 1, GETDATE())",
            new
            {
                p.Nome, p.CategoriaId, p.CodigoBarras,
                p.PrecoVenda, p.PrecoCusto,
                EstoqueAtual  = estoqueInicial,
                p.EstoqueMinimo
            });
        return id;
    }

    public async Task UpdateAsync(Produto p)
    {
        using var c = db.Create();
        await c.ExecuteAsync(@"
            UPDATE adega.Produtos
            SET Nome          = COALESCE(@Nome,         Nome),
                CategoriaId   = COALESCE(@CategoriaId,  CategoriaId),
                CodigoBarras  = COALESCE(@CodigoBarras, CodigoBarras),
                PrecoVenda    = COALESCE(@PrecoVenda,   PrecoVenda),
                PrecoCusto    = COALESCE(@PrecoCusto,   PrecoCusto),
                EstoqueMinimo = COALESCE(@EstoqueMinimo,EstoqueMinimo),
                Ativo         = COALESCE(@Ativo,        Ativo)
            WHERE ProdutoId = @ProdutoId", p);
    }
}
