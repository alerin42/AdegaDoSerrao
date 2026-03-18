using AdegaSerrao.Api.Data.Interfaces;
using AdegaSerrao.Api.Models.Entities;
using Dapper;

namespace AdegaSerrao.Api.Data.Repositories;

public sealed class UsuarioRepository(IDbConnectionFactory db) : IUsuarioRepository
{
    public async Task<IEnumerable<Usuario>> GetAllAsync()
    {
        using var c = db.Create();
        return await c.QueryAsync<Usuario>(
            "SELECT * FROM adega.Usuarios ORDER BY Nome");
    }

    public async Task<Usuario?> GetByIdAsync(int id)
    {
        using var c = db.Create();
        return await c.QueryFirstOrDefaultAsync<Usuario>(
            "SELECT * FROM adega.Usuarios WHERE UsuarioId = @id", new { id });
    }

    public async Task<Usuario?> GetByApelidoAsync(string apelido)
    {
        using var c = db.Create();
        return await c.QueryFirstOrDefaultAsync<Usuario>(
            "SELECT * FROM adega.Usuarios WHERE Apelido = @apelido AND Ativo = 1", new { apelido });
    }

    public async Task<int> CreateAsync(Usuario u)
    {
        using var c = db.Create();
        return await c.QuerySingleAsync<int>(@"
            INSERT INTO adega.Usuarios (Nome, Apelido, Emoji, Perfil, SenhaHash, Ativo, CriadoEm)
            OUTPUT INSERTED.UsuarioId
            VALUES (@Nome, @Apelido, @Emoji, @Perfil, @SenhaHash, 1, GETDATE())", u);
    }

    public async Task UpdateAsync(Usuario u)
    {
        using var c = db.Create();
        await c.ExecuteAsync(@"
            UPDATE adega.Usuarios
            SET Nome = @Nome, Apelido = @Apelido, Emoji = @Emoji,
                Perfil = @Perfil, SenhaHash = @SenhaHash, Ativo = @Ativo
            WHERE UsuarioId = @UsuarioId", u);
    }

    public async Task DeleteAsync(int id)
    {
        using var c = db.Create();
        await c.ExecuteAsync(
            "UPDATE adega.Usuarios SET Ativo = 0 WHERE UsuarioId = @id", new { id });
    }
}
