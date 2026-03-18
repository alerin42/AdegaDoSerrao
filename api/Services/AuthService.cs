using AdegaSerrao.Api.Data.Interfaces;
using AdegaSerrao.Api.Models.DTOs;
using AdegaSerrao.Api.Services.Interfaces;
using Microsoft.IdentityModel.Tokens;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;

namespace AdegaSerrao.Api.Services;

public sealed class AuthService(
    IUsuarioRepository usuarioRepo,
    ICaixaRepository   caixaRepo,
    IPasswordHasher    hasher,
    IConfiguration     config) : IAuthService
{
    private const int TokenExpiracaoHoras = 8;

    public async Task<LoginResponse> LoginAsync(LoginRequest req)
    {
        var usuario = await usuarioRepo.GetByApelidoAsync(req.Apelido)
            ?? throw new UnauthorizedAccessException("Usuário ou senha inválidos.");

        if (!hasher.Verify(req.Senha, usuario.SenhaHash))
            throw new UnauthorizedAccessException("Usuário ou senha inválidos.");

        var caixaAberta = await caixaRepo.GetAbertoAsync(usuario.UsuarioId);
        var expira      = DateTime.UtcNow.AddHours(TokenExpiracaoHoras);
        var token       = GerarToken(usuario.UsuarioId, usuario.Apelido, usuario.Perfil, expira);

        return new LoginResponse(
            Token:     token,
            Expira:    expira,
            UsuarioId: usuario.UsuarioId,
            Nome:      usuario.Nome,
            Apelido:   usuario.Apelido,
            Emoji:     usuario.Emoji,
            Perfil:    usuario.Perfil,
            CaixaId:   caixaAberta?.CaixaId);
    }

    private string GerarToken(int usuarioId, string apelido, string perfil, DateTime expira)
    {
        var chave = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(config["Jwt:Key"]!));
        var creds = new SigningCredentials(chave, SecurityAlgorithms.HmacSha256);

        var claims = new[]
        {
            new Claim(JwtRegisteredClaimNames.Sub, usuarioId.ToString()),
            new Claim("apelido",                   apelido),
            new Claim(ClaimTypes.Role,             perfil),
            new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
        };

        var jwt = new JwtSecurityToken(
            issuer:             config["Jwt:Issuer"],
            audience:           config["Jwt:Audience"],
            claims:             claims,
            expires:            expira,
            signingCredentials: creds);

        return new JwtSecurityTokenHandler().WriteToken(jwt);
    }
}
