using AdegaSerrao.Api.Data.Interfaces;
using AdegaSerrao.Api.Domain;
using AdegaSerrao.Api.Models.DTOs;
using AdegaSerrao.Api.Models.Entities;
using AdegaSerrao.Api.Services.Interfaces;

namespace AdegaSerrao.Api.Services;

public sealed class VendaService(
    IVendaRepository          vendaRepository,
    IFormaPagamentoRepository formaPagamentoRepository,
    IUsuarioRepository        usuarioRepository) : IVendaService
{
    public async Task<VendaFinalizadaResponse> FinalizarAsync(
        int caixaId, int usuarioId, FinalizarVendaRequest req)
    {
        var formaPagamento = await formaPagamentoRepository.GetByIdAsync(req.FormaPagamentoId)
            ?? throw new KeyNotFoundException("Forma de pagamento não encontrada.");

        var vendaId = await vendaRepository.FinalizarAsync(
            caixaId, usuarioId, req, formaPagamento.FormaPagamentoId);

        var venda    = await vendaRepository.GetByIdAsync(vendaId)
            ?? throw new InvalidOperationException("Erro ao recuperar venda finalizada.");
        var operador = await usuarioRepository.GetByIdAsync(usuarioId);

        return new VendaFinalizadaResponse(
            VendaId:        venda.VendaId,
            NumeroVenda:    venda.NumeroVenda,
            Total:          venda.Total,
            Troco:          venda.Troco,
            FormaPagamento: formaPagamento.Descricao,
            Operador:       operador?.Apelido ?? string.Empty,
            Horario:        venda.CriadaEm);
    }

    public async Task CancelarAsync(int vendaId)
    {
        var venda = await vendaRepository.GetByIdAsync(vendaId)
            ?? throw new KeyNotFoundException("Venda não encontrada.");

        if (venda.Status == StatusVenda.Cancelada)
            throw new InvalidOperationException("Venda já está cancelada.");

        await vendaRepository.CancelarAsync(vendaId);
    }

    public async Task<Venda> GetByIdAsync(int id)
        => await vendaRepository.GetByIdAsync(id)
           ?? throw new KeyNotFoundException("Venda não encontrada.");

    public Task<IEnumerable<Venda>> GetByCaixaAsync(int caixaId)
        => vendaRepository.GetByCaixaAsync(caixaId);
}
