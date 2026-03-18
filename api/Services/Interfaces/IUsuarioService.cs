using AdegaSerrao.Api.Models.DTOs;
using AdegaSerrao.Api.Models.Entities;

namespace AdegaSerrao.Api.Services.Interfaces;

public interface IUsuarioService
{
    Task<IEnumerable<Usuario>> GetAllAsync();
    Task<Usuario>              GetByIdAsync(int id);
    Task<int>                  CreateAsync(CriarUsuarioRequest req);
    Task                       UpdateAsync(int id, AtualizarUsuarioRequest req);
    Task                       DeleteAsync(int id);
}
