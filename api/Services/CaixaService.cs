using AdegaSerrao.Api.Data.Interfaces;
using AdegaSerrao.Api.Domain;
using AdegaSerrao.Api.Models.DTOs;
using AdegaSerrao.Api.Models.Entities;
using AdegaSerrao.Api.Services.Interfaces;

namespace AdegaSerrao.Api.Services;

public sealed class CaixaService(ICaixaRepository caixaRepository) : ICaixaService
{
    public async Task<Caixa> AbrirAsync(int usuarioId, AbrirCaixaRequest req)
    {
        var caixaExistente = await caixaRepository.GetAbertoAsync(usuarioId);
        if (caixaExistente is not null)
            throw new InvalidOperationException("Já existe um caixa aberto para este operador.");

        var novoCaixaId = await caixaRepository.AbrirAsync(usuarioId, req.NumeroCaixa, req.FundoTroco);
        return (await caixaRepository.GetByIdAsync(novoCaixaId))!;
    }

    public async Task<Caixa> GetAbertoAsync(int usuarioId)
        => await caixaRepository.GetAbertoAsync(usuarioId)
           ?? throw new KeyNotFoundException("Nenhum caixa aberto para este operador.");

    public async Task FecharAsync(int caixaId, int usuarioId, FecharCaixaRequest req)
    {
        var caixa = await caixaRepository.GetByIdAsync(caixaId)
            ?? throw new KeyNotFoundException("Caixa não encontrado.");

        if (caixa.Status != StatusCaixa.Aberto)
            throw new InvalidOperationException("Caixa já está fechado.");

        await caixaRepository.FecharAsync(caixaId, req.SaldoFisico, req.Observacao);
    }

    public Task MovimentarAsync(int caixaId, int usuarioId, MovimentarCaixaRequest req)
        => caixaRepository.MovimentarAsync(caixaId, usuarioId, req.Tipo, req.Valor, req.Descricao);

    public Task<IEnumerable<MovimentacaoCaixa>> GetMovimentacoesAsync(int caixaId)
        => caixaRepository.GetMovimentacoesAsync(caixaId);
}
