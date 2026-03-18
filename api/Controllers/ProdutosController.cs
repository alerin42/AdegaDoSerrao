using AdegaSerrao.Api.Domain;
using AdegaSerrao.Api.Models.DTOs;
using AdegaSerrao.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AdegaSerrao.Api.Controllers;

[Route("api/produtos")]
[Authorize]
public sealed class ProdutosController(IProdutoService produtoService) : AuthenticatedController
{
    [HttpGet]
    public async Task<IActionResult> GetAll(
        [FromQuery] int?  categoriaId  = null,
        [FromQuery] bool  apenasAtivos = false)
        => Ok(ApiResponse<object>.Ok(await produtoService.GetAllAsync(categoriaId, apenasAtivos)));

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
        => Ok(ApiResponse<object>.Ok(await produtoService.GetByIdAsync(id)));

    [HttpGet("barcode/{codigo}")]
    public async Task<IActionResult> GetByBarcode(string codigo)
    {
        var produto = await produtoService.GetByCodigoBarrasAsync(codigo);
        if (produto is null)
            return NotFound(ApiResponse<object>.Fail("Produto não encontrado."));
        return Ok(ApiResponse<object>.Ok(produto));
    }

    [HttpGet("search")]
    public async Task<IActionResult> Search([FromQuery] string q)
        => Ok(ApiResponse<object>.Ok(await produtoService.SearchAsync(q)));

    [HttpGet("estoque-critico")]
    public async Task<IActionResult> EstoqueCritico()
        => Ok(ApiResponse<object>.Ok(await produtoService.GetEstoqueCriticoAsync()));

    [HttpPost]
    [Authorize(Roles = Perfil.AdminOuEstoque)]
    public async Task<IActionResult> Create([FromBody] CriarProdutoRequest req)
    {
        var id = await produtoService.CreateAsync(req);
        return CreatedAtAction(nameof(GetById), new { id }, ApiResponse<object>.Ok(new { id }));
    }

    [HttpPatch("{id:int}")]
    [Authorize(Roles = Perfil.AdminOuEstoque)]
    public async Task<IActionResult> Update(int id, [FromBody] AtualizarProdutoRequest req)
    {
        await produtoService.UpdateAsync(id, req);
        return NoContent();
    }
}
