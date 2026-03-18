namespace AdegaSerrao.Api.Services.Interfaces;

public interface ICsvService
{
    Task<byte[]> VendasAsync(int? caixaId, DateTime? de, DateTime? ate);
    Task<byte[]> EstoqueAsync();
    Task<byte[]> MovimentacoesEstoqueAsync(int? produtoId);
    Task<byte[]> MovimentacoesCaixaAsync(int caixaId);
}
