using AdegaSerrao.Api.Data.Interfaces;
using AdegaSerrao.Api.Models.DTOs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AdegaSerrao.Api.Controllers;

[ApiController]
[Route("api/formas-pagamento")]
[Authorize]
public sealed class FormasPagamentoController(IFormaPagamentoRepository repo) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAll()
        => Ok(ApiResponse<object>.Ok(await repo.GetAllAsync()));
}
