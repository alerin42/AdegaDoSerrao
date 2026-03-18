using AdegaSerrao.Api.Models.DTOs;
using AdegaSerrao.Api.Models.Entities;

namespace AdegaSerrao.Api.Services.Interfaces;

public interface IVendaService
{
    Task<VendaFinalizadaResponse> FinalizarAsync(int caixaId, int usuarioId, FinalizarVendaRequest req);
    Task                          CancelarAsync(int vendaId);
    Task<Venda>                   GetByIdAsync(int id);
    Task<IEnumerable<Venda>>      GetByCaixaAsync(int caixaId);
}
