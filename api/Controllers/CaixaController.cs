using AdegaSerrao.Api.Domain;
using AdegaSerrao.Api.Models.DTOs;
using AdegaSerrao.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AdegaSerrao.Api.Controllers;

[Route("api/caixa")]
[Authorize]
public sealed class CaixaController(ICaixaService caixaService) : AuthenticatedController
{
    [HttpPost("abrir")]
    [Authorize(Roles = Perfil.AdminOuCaixa)]
    public async Task<IActionResult> Abrir([FromBody] AbrirCaixaRequest req)
    {
        var caixa = await caixaService.AbrirAsync(UsuarioId, req);
        return Ok(ApiResponse<object>.Ok(caixa));
    }

    [HttpGet("aberto")]
    public async Task<IActionResult> GetAberto()
        => Ok(ApiResponse<object>.Ok(await caixaService.GetAbertoAsync(UsuarioId)));

    [HttpPost("{id:int}/fechar")]
    [Authorize(Roles = Perfil.AdminOuCaixa)]
    public async Task<IActionResult> Fechar(int id, [FromBody] FecharCaixaRequest req)
    {
        await caixaService.FecharAsync(id, UsuarioId, req);
        return NoContent();
    }

    [HttpPost("{id:int}/movimentar")]
    [Authorize(Roles = Perfil.AdminOuCaixa)]
    public async Task<IActionResult> Movimentar(int id, [FromBody] MovimentarCaixaRequest req)
    {
        await caixaService.MovimentarAsync(id, UsuarioId, req);
        return NoContent();
    }

    [HttpGet("{id:int}/movimentacoes")]
    public async Task<IActionResult> GetMovimentacoes(int id)
        => Ok(ApiResponse<object>.Ok(await caixaService.GetMovimentacoesAsync(id)));
}
