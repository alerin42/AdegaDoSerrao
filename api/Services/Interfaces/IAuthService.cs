using AdegaSerrao.Api.Models.DTOs;

namespace AdegaSerrao.Api.Services.Interfaces;

public interface IAuthService
{
    Task<LoginResponse> LoginAsync(LoginRequest req);
}
