using AdegaSerrao.Api.Data.Interfaces;
using AdegaSerrao.Api.Models.DTOs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AdegaSerrao.Api.Controllers;

[ApiController]
[Route("api/estoque")]
[Authorize(Roles = "admin,estoque")]
public sealed class EstoqueController(IEstoqueRepository repo) : ControllerBase
{
    private int UsuarioId => int.Parse(
        User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)!.Value);

    [HttpPost("entrada")]
    public async Task<IActionResult> Entrada([FromBody] EntradaEstoqueRequest req)
    {
        await repo.EntradaAsync(
            UsuarioId, req.ProdutoId, req.Quantidade,
            req.PrecoCusto, req.NotaFiscal, req.Motivo);
        return NoContent();
    }

    [HttpPost("ajuste")]
    public async Task<IActionResult> Ajuste([FromBody] AjusteEstoqueRequest req)
    {
        await repo.AjusteAsync(UsuarioId, req.ProdutoId, req.Tipo, req.Quantidade, req.Motivo);
        return NoContent();
    }

    [HttpGet("movimentacoes")]
    public async Task<IActionResult> GetMovimentacoes(
        [FromQuery] int? produtoId = null,
        [FromQuery] int  top       = 50)
        => Ok(ApiResponse<object>.Ok(await repo.GetMovimentacoesAsync(produtoId, top)));
}
