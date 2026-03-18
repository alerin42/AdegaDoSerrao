using AdegaSerrao.Api.Models.DTOs;
using System.Text.Json;

namespace AdegaSerrao.Api.Middleware;

public sealed class ExceptionMiddleware(RequestDelegate next, ILogger<ExceptionMiddleware> logger)
{
    private static readonly JsonSerializerOptions JsonOpts =
        new() { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };

    public async Task InvokeAsync(HttpContext ctx)
    {
        try
        {
            await next(ctx);
        }
        catch (Exception ex)
        {
            await HandleAsync(ctx, ex);
        }
    }

    private async Task HandleAsync(HttpContext ctx, Exception ex)
    {
        var (status, message) = ex switch
        {
            UnauthorizedAccessException => (401, ex.Message),
            KeyNotFoundException        => (404, ex.Message),
            InvalidOperationException   => (422, ex.Message),
            _                           => (500, "Erro interno. Tente novamente.")
        };

        if (status == 500)
            logger.LogError(ex, "Unhandled exception");

        ctx.Response.StatusCode  = status;
        ctx.Response.ContentType = "application/json";

        var body = ApiResponse<object>.Fail(message);
        await ctx.Response.WriteAsync(JsonSerializer.Serialize(body, JsonOpts));
    }
}
