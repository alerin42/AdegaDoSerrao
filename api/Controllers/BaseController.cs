using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace AdegaSerrao.Api.Controllers;

/// <summary>
/// Base para controllers que precisam acessar o usuário autenticado.
/// Centraliza a extração do UsuarioId do JWT para não duplicar
/// a mesma expressão em cada controller.
/// </summary>
[ApiController]
public abstract class AuthenticatedController : ControllerBase
{
    protected int UsuarioId =>
        int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    protected string UsuarioPerfil =>
        User.FindFirstValue(ClaimTypes.Role) ?? string.Empty;
}
