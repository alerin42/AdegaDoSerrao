using AdegaSerrao.Api.Domain;
using AdegaSerrao.Api.Models.DTOs;
using AdegaSerrao.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AdegaSerrao.Api.Controllers;

[Route("api/vendas")]
[Authorize]
public sealed class VendasController(IVendaService vendaService) : AuthenticatedController
{
    [HttpPost("finalizar")]
    [Authorize(Roles = Perfil.AdminOuCaixa)]
    public async Task<IActionResult> Finalizar(
        [FromQuery] int                caixaId,
        [FromBody]  FinalizarVendaRequest req)
    {
        var resultado = await vendaService.FinalizarAsync(caixaId, UsuarioId, req);
        return Ok(ApiResponse<VendaFinalizadaResponse>.Ok(resultado));
    }

    [HttpPost("{id:int}/cancelar")]
    [Authorize(Roles = Perfil.AdminOuCaixa)]
    public async Task<IActionResult> Cancelar(int id)
    {
        await vendaService.CancelarAsync(id);
        return NoContent();
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
        => Ok(ApiResponse<object>.Ok(await vendaService.GetByIdAsync(id)));

    [HttpGet("caixa/{caixaId:int}")]
    public async Task<IActionResult> GetByCaixa(int caixaId)
        => Ok(ApiResponse<object>.Ok(await vendaService.GetByCaixaAsync(caixaId)));
}
