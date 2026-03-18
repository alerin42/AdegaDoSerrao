using AdegaSerrao.Api.Data.Interfaces;
using AdegaSerrao.Api.Models.DTOs;
using AdegaSerrao.Api.Models.Entities;
using AdegaSerrao.Api.Services.Interfaces;

namespace AdegaSerrao.Api.Services;

public sealed class UsuarioService(
    IUsuarioRepository usuarioRepository,
    IPasswordHasher    hasher) : IUsuarioService
{
    public Task<IEnumerable<Usuario>> GetAllAsync()
        => usuarioRepository.GetAllAsync();

    public async Task<Usuario> GetByIdAsync(int id)
        => await usuarioRepository.GetByIdAsync(id)
           ?? throw new KeyNotFoundException($"Usuário {id} não encontrado.");

    public async Task<int> CreateAsync(CriarUsuarioRequest req)
    {
        var novoUsuario = new Usuario
        {
            Nome      = req.Nome,
            Apelido   = req.Apelido,
            Emoji     = req.Emoji ?? "👤",
            Perfil    = req.Perfil,
            SenhaHash = hasher.Hash(req.Senha),
            Ativo     = true
        };
        return await usuarioRepository.CreateAsync(novoUsuario);
    }

    public async Task UpdateAsync(int id, AtualizarUsuarioRequest req)
    {
        var usuario = await usuarioRepository.GetByIdAsync(id)
            ?? throw new KeyNotFoundException($"Usuário {id} não encontrado.");

        AplicarAlteracoes(usuario, req);
        await usuarioRepository.UpdateAsync(usuario);
    }

    public Task DeleteAsync(int id)
        => usuarioRepository.DeleteAsync(id);

    private void AplicarAlteracoes(Usuario usuario, AtualizarUsuarioRequest req)
    {
        if (req.Nome    is not null) usuario.Nome      = req.Nome;
        if (req.Apelido is not null) usuario.Apelido   = req.Apelido;
        if (req.Emoji   is not null) usuario.Emoji     = req.Emoji;
        if (req.Perfil  is not null) usuario.Perfil    = req.Perfil;
        if (req.Ativo   is not null) usuario.Ativo     = req.Ativo.Value;
        if (req.Senha   is not null) usuario.SenhaHash = hasher.Hash(req.Senha);
    }
}
