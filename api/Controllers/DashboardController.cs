using AdegaSerrao.Api.Models.DTOs;
using AdegaSerrao.Api.Services;
using AdegaSerrao.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AdegaSerrao.Api.Controllers;

[ApiController]
[Route("api/dashboard")]
[Authorize]
public sealed class DashboardController(IDashboardService svc) : ControllerBase
{
    [HttpGet("diario/{caixaId:int}")]
    public async Task<IActionResult> Diario(int caixaId)
        => Ok(ApiResponse<DashboardDiario>.Ok(await svc.GetDiarioAsync(caixaId)));

    [HttpGet("semanal")]
    public async Task<IActionResult> Semanal()
        => Ok(ApiResponse<DashboardSemanal>.Ok(await svc.GetSemanalAsync()));

    [HttpGet("mensal")]
    public async Task<IActionResult> Mensal(
        [FromQuery] int ano = 0,
        [FromQuery] int mes = 0)
    {
        if (ano == 0) ano = DateTime.Now.Year;
        if (mes == 0) mes = DateTime.Now.Month;
        return Ok(ApiResponse<DashboardMensal>.Ok(await svc.GetMensalAsync(ano, mes)));
    }
}
