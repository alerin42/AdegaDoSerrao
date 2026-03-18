using AdegaSerrao.Api.Data;
using AdegaSerrao.Api.Data.Interfaces;
using AdegaSerrao.Api.Data.Repositories;
using AdegaSerrao.Api.Middleware;
using AdegaSerrao.Api.Services;
using AdegaSerrao.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using System.Text;

var builder = WebApplication.CreateBuilder(args);

// ── Banco de dados ────────────────────────────────────────────
var connStr = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? throw new InvalidOperationException("ConnectionString 'DefaultConnection' não configurada.");

builder.Services.AddSingleton<IDbConnectionFactory>(_ => new SqlConnectionFactory(connStr));

// ── Repositórios ──────────────────────────────────────────────
builder.Services.AddScoped<IUsuarioRepository,        UsuarioRepository>();
builder.Services.AddScoped<ICategoriaRepository,      CategoriaRepository>();
builder.Services.AddScoped<IProdutoRepository,        ProdutoRepository>();
builder.Services.AddScoped<ICaixaRepository,          CaixaRepository>();
builder.Services.AddScoped<IVendaRepository,          VendaRepository>();
builder.Services.AddScoped<IFormaPagamentoRepository, FormaPagamentoRepository>();
builder.Services.AddScoped<IEstoqueRepository,        EstoqueRepository>();

// ── Serviços ──────────────────────────────────────────────────
builder.Services.AddSingleton<IPasswordHasher, Argon2IdHasher>();
builder.Services.AddScoped<IAuthService,       AuthService>();
builder.Services.AddScoped<IUsuarioService,    UsuarioService>();
builder.Services.AddScoped<IProdutoService,    ProdutoService>();
builder.Services.AddScoped<ICaixaService,      CaixaService>();
builder.Services.AddScoped<IVendaService,      VendaService>();
builder.Services.AddScoped<IDashboardService,  DashboardService>();
builder.Services.AddScoped<ICsvService,        CsvService>();

// ── JWT ───────────────────────────────────────────────────────
var jwtKey = builder.Configuration["Jwt:Key"]
    ?? throw new InvalidOperationException("Jwt:Key não configurada.");

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(opts =>
    {
        opts.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer           = true,
            ValidateAudience         = true,
            ValidateLifetime         = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer              = builder.Configuration["Jwt:Issuer"],
            ValidAudience            = builder.Configuration["Jwt:Audience"],
            IssuerSigningKey         = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
            ClockSkew                = TimeSpan.Zero
        };
    });

builder.Services.AddAuthorization();

// ── CORS ──────────────────────────────────────────────────────
var allowedOrigins = builder.Configuration.GetSection("Cors:Origins").Get<string[]>()
    ?? ["http://localhost:5000"];

builder.Services.AddCors(opts => opts.AddPolicy("AdegaPolicy", policy =>
    policy.WithOrigins(allowedOrigins)
          .AllowAnyHeader()
          .AllowAnyMethod()
          .AllowCredentials()));

// ── Controllers + Swagger ─────────────────────────────────────
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo { Title = "Adega do Serrão API", Version = "v1" });
    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        In     = ParameterLocation.Header,
        Name   = "Authorization",
        Type   = SecuritySchemeType.Http,
        Scheme = "bearer"
    });
    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {{
        new OpenApiSecurityScheme
        {
            Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" }
        },
        Array.Empty<string>()
    }});
});

// ── Pipeline ──────────────────────────────────────────────────
var app = builder.Build();

app.UseMiddleware<ExceptionMiddleware>();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseCors("AdegaPolicy");
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

app.UseDefaultFiles();
app.UseStaticFiles();
app.MapFallbackToFile("index.html");

app.Run();
