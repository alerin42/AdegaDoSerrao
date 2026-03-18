using AdegaSerrao.Api.Domain;
using AdegaSerrao.Api.Services;
using AdegaSerrao.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AdegaSerrao.Api.Controllers;

[ApiController]
[Route("api/relatorios/csv")]
[Authorize(Roles = Perfil.Admin)]
public sealed class RelatoriosController(ICsvService csv) : ControllerBase
{
    [HttpGet("vendas")]
    public async Task<IActionResult> Vendas(
        [FromQuery] int?     caixaId    = null,
        [FromQuery] DateTime? dataInicio = null,
        [FromQuery] DateTime? dataFim    = null)
    {
        var bytes = await csv.VendasAsync(caixaId, dataInicio, dataFim);
        return File(bytes, "text/csv; charset=utf-8", $"vendas_{Today()}.csv");
    }

    [HttpGet("estoque")]
    [Authorize(Roles = "admin,estoque")]
    public async Task<IActionResult> Estoque()
    {
        var bytes = await csv.EstoqueAsync();
        return File(bytes, "text/csv; charset=utf-8", $"estoque_{Today()}.csv");
    }

    [HttpGet("movimentacoes-estoque")]
    public async Task<IActionResult> MovimentacoesEstoque([FromQuery] int? produtoId = null)
    {
        var bytes = await csv.MovimentacoesEstoqueAsync(produtoId);
        return File(bytes, "text/csv; charset=utf-8", $"mov_estoque_{Today()}.csv");
    }

    [HttpGet("movimentacoes-caixa/{caixaId:int}")]
    public async Task<IActionResult> MovimentacoesCaixa(int caixaId)
    {
        var bytes = await csv.MovimentacoesCaixaAsync(caixaId);
        return File(bytes, "text/csv; charset=utf-8", $"mov_caixa_{caixaId}_{Today()}.csv");
    }

    private static string Today() =>
        DateTime.Now.ToString("yyyyMMdd");
}
