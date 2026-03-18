namespace AdegaSerrao.Api.Models.DTOs;

// ── Wrapper padrão ────────────────────────────────────────────
public record ApiResponse<T>(bool Success, T? Data, string? Message = null)
{
    public static ApiResponse<T> Ok(T data)           => new(true, data);
    public static ApiResponse<T> Fail(string message) => new(false, default, message);
}

// ── Auth ──────────────────────────────────────────────────────
public record LoginResponse(
    string   Token,
    DateTime Expira,
    int      UsuarioId,
    string   Nome,
    string   Apelido,
    string   Emoji,
    string   Perfil,
    int?     CaixaId);

// ── Venda ─────────────────────────────────────────────────────
public record VendaFinalizadaResponse(
    int      VendaId,
    int      NumeroVenda,
    decimal  Total,
    decimal  Troco,
    string   FormaPagamento,
    string   Operador,
    DateTime Horario);

// ── Dashboard ─────────────────────────────────────────────────
public record DashboardDiario(
    decimal TotalVendas,
    int     NumeroTransacoes,
    decimal TicketMedio,
    decimal SaldoCaixa,
    IEnumerable<VendasPorHora>  VendasHora,
    IEnumerable<TopProduto>     TopProdutos,
    IEnumerable<EstoqueCritico> Criticos);

public record DashboardSemanal(
    decimal TotalVendas,
    int     NumeroTransacoes,
    decimal TicketMedio,
    IEnumerable<VendasPorDia> VendasDia);

public record DashboardMensal(
    decimal TotalVendas,
    int     NumeroTransacoes,
    decimal TicketMedio,
    IEnumerable<VendasPorDia> VendasDia);

public record VendasPorHora(string Hora,    decimal Total, int Qtd);
public record VendasPorDia (string DiaSemana, string Data, decimal Total, int Qtd);
public record TopProduto   (string Nome,    int Quantidade, decimal Total);
public record EstoqueCritico(int ProdutoId, string Nome, int EstoqueAtual, int EstoqueMinimo, string Status);
