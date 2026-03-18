using AdegaSerrao.Api.Models.DTOs;
using AdegaSerrao.Api.Models.Entities;

namespace AdegaSerrao.Api.Services.Interfaces;

public interface ICaixaService
{
    Task<Caixa>                          AbrirAsync(int usuarioId, AbrirCaixaRequest req);
    Task<Caixa>                          GetAbertoAsync(int usuarioId);
    Task                                 FecharAsync(int caixaId, int usuarioId, FecharCaixaRequest req);
    Task                                 MovimentarAsync(int caixaId, int usuarioId, MovimentarCaixaRequest req);
    Task<IEnumerable<MovimentacaoCaixa>> GetMovimentacoesAsync(int caixaId);
}
