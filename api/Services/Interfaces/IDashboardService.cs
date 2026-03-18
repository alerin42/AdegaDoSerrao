using AdegaSerrao.Api.Models.DTOs;

namespace AdegaSerrao.Api.Services.Interfaces;

public interface IDashboardService
{
    Task<DashboardDiario>  GetDiarioAsync(int caixaId);
    Task<DashboardSemanal> GetSemanalAsync();
    Task<DashboardMensal>  GetMensalAsync(int ano, int mes);
}
