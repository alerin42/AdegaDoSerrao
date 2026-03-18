using AdegaSerrao.Api.Data.Interfaces;
using AdegaSerrao.Api.Models.Entities;
using Dapper;

namespace AdegaSerrao.Api.Data.Repositories;

public sealed class CategoriaRepository(IDbConnectionFactory db) : ICategoriaRepository
{
    public async Task<IEnumerable<Categoria>> GetAllAsync()
    {
        using var c = db.Create();
        return await c.QueryAsync<Categoria>(
            "SELECT * FROM adega.Categorias WHERE Ativo = 1 ORDER BY Nome");
    }

    public async Task<Categoria?> GetByIdAsync(int id)
    {
        using var c = db.Create();
        return await c.QueryFirstOrDefaultAsync<Categoria>(
            "SELECT * FROM adega.Categorias WHERE CategoriaId = @id", new { id });
    }

    public async Task<int> CreateAsync(Categoria cat)
    {
        using var c = db.Create();
        return await c.QuerySingleAsync<int>(@"
            INSERT INTO adega.Categorias (Nome, Icone, Cor, Ativo)
            OUTPUT INSERTED.CategoriaId
            VALUES (@Nome, @Icone, @Cor, 1)", cat);
    }

    public async Task UpdateAsync(Categoria cat)
    {
        using var c = db.Create();
        await c.ExecuteAsync(@"
            UPDATE adega.Categorias
            SET Nome = @Nome, Icone = @Icone, Cor = @Cor
            WHERE CategoriaId = @CategoriaId", cat);
    }

    public async Task DeleteAsync(int id)
    {
        using var c = db.Create();
        await c.ExecuteAsync(
            "UPDATE adega.Categorias SET Ativo = 0 WHERE CategoriaId = @id", new { id });
    }

    public async Task<bool> HasProdutosAsync(int categoriaId)
    {
        using var c = db.Create();
        var count = await c.QuerySingleAsync<int>(
            "SELECT COUNT(1) FROM adega.Produtos WHERE CategoriaId = @categoriaId AND Ativo = 1",
            new { categoriaId });
        return count > 0;
    }
}
