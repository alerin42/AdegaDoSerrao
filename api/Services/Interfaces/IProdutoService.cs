using AdegaSerrao.Api.Models.DTOs;
using AdegaSerrao.Api.Models.Entities;

namespace AdegaSerrao.Api.Services.Interfaces;

public interface IProdutoService
{
    Task<IEnumerable<Produto>> GetAllAsync(int? categoriaId, bool apenasAtivos);
    Task<Produto>              GetByIdAsync(int id);
    Task<Produto?>             GetByCodigoBarrasAsync(string codigo);
    Task<IEnumerable<Produto>> SearchAsync(string termo);
    Task<IEnumerable<Produto>> GetEstoqueCriticoAsync();
    Task<int>                  CreateAsync(CriarProdutoRequest req);
    Task                       UpdateAsync(int id, AtualizarProdutoRequest req);
}
