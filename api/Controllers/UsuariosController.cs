using AdegaSerrao.Api.Domain;
using AdegaSerrao.Api.Models.DTOs;
using AdegaSerrao.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AdegaSerrao.Api.Controllers;

[Route("api/usuarios")]
[Authorize(Roles = Perfil.Admin)]
public sealed class UsuariosController(IUsuarioService usuarioService) : AuthenticatedController
{
    [HttpGet]
    public async Task<IActionResult> GetAll()
        => Ok(ApiResponse<object>.Ok(await usuarioService.GetAllAsync()));

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
        => Ok(ApiResponse<object>.Ok(await usuarioService.GetByIdAsync(id)));

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CriarUsuarioRequest req)
    {
        var id = await usuarioService.CreateAsync(req);
        return CreatedAtAction(nameof(GetById), new { id }, ApiResponse<object>.Ok(new { id }));
    }

    [HttpPatch("{id:int}")]
    public async Task<IActionResult> Update(int id, [FromBody] AtualizarUsuarioRequest req)
    {
        await usuarioService.UpdateAsync(id, req);
        return NoContent();
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        await usuarioService.DeleteAsync(id);
        return NoContent();
    }
}
