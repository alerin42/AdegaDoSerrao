using AdegaSerrao.Api.Domain;
using AdegaSerrao.Api.Data.Interfaces;
using AdegaSerrao.Api.Models.DTOs;
using AdegaSerrao.Api.Models.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AdegaSerrao.Api.Controllers;

[ApiController]
[Route("api/categorias")]
[Authorize]
public sealed class CategoriasController(ICategoriaRepository repo) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAll()
        => Ok(ApiResponse<object>.Ok(await repo.GetAllAsync()));

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var cat = await repo.GetByIdAsync(id);
        if (cat is null) return NotFound(ApiResponse<object>.Fail("Categoria não encontrada."));
        return Ok(ApiResponse<object>.Ok(cat));
    }

    [HttpPost]
    [Authorize(Roles = Perfil.Admin)]
    public async Task<IActionResult> Create([FromBody] CriarCategoriaRequest req)
    {
        var cat = new Categoria { Nome = req.Nome, Icone = req.Icone ?? "📦", Cor = req.Cor };
        var id  = await repo.CreateAsync(cat);
        return CreatedAtAction(nameof(GetById), new { id }, ApiResponse<object>.Ok(new { id }));
    }

    [HttpPatch("{id:int}")]
    [Authorize(Roles = Perfil.Admin)]
    public async Task<IActionResult> Update(int id, [FromBody] AtualizarCategoriaRequest req)
    {
        var cat = await repo.GetByIdAsync(id);
        if (cat is null) return NotFound(ApiResponse<object>.Fail("Categoria não encontrada."));

        if (req.Nome  is not null) cat.Nome  = req.Nome;
        if (req.Icone is not null) cat.Icone = req.Icone;
        if (req.Cor   is not null) cat.Cor   = req.Cor;

        await repo.UpdateAsync(cat);
        return NoContent();
    }

    [HttpDelete("{id:int}")]
    [Authorize(Roles = Perfil.Admin)]
    public async Task<IActionResult> Delete(int id)
    {
        if (await repo.HasProdutosAsync(id))
            return UnprocessableEntity(ApiResponse<object>.Fail(
                "Categoria possui produtos ativos. Desative-os primeiro."));

        await repo.DeleteAsync(id);
        return NoContent();
    }
}
