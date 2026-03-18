using AdegaSerrao.Api.Models.DTOs;
using AdegaSerrao.Api.Services;
using AdegaSerrao.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AdegaSerrao.Api.Controllers;

[ApiController]
[Route("api/auth")]
public sealed class AuthController(IAuthService authService) : ControllerBase
{
    [HttpPost("login")]
    [AllowAnonymous]
    public async Task<ActionResult<ApiResponse<LoginResponse>>> Login([FromBody] LoginRequest req)
    {
        var result = await authService.LoginAsync(req);
        return Ok(ApiResponse<LoginResponse>.Ok(result));
    }

    [HttpGet("me")]
    [Authorize]
    public IActionResult Me()
    {
        var id      = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
        var apelido = User.FindFirst("apelido")?.Value;
        var perfil  = User.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value;
        return Ok(new { id, apelido, perfil });
    }
}
