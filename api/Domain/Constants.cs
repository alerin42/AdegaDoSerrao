namespace AdegaSerrao.Api.Domain;

/// <summary>
/// Status possíveis de uma venda. Centralizado para evitar magic strings
/// espalhadas pelo código e facilitar refatorações futuras.
/// </summary>
public static class StatusVenda
{
    public const string Concluida = "concluida";
    public const string Cancelada = "cancelada";
}

/// <summary>
/// Status possíveis de um caixa.
/// </summary>
public static class StatusCaixa
{
    public const string Aberto  = "aberto";
    public const string Fechado = "fechado";
}

/// <summary>
/// Perfis de acesso dos usuários.
/// Usado em [Authorize(Roles = ...)] e nas regras de negócio.
/// </summary>
public static class Perfil
{
    public const string Admin   = "admin";
    public const string Caixa   = "caixa";
    public const string Estoque = "estoque";

    // Combinações usadas nos atributos [Authorize]
    public const string AdminOuCaixa   = $"{Admin},{Caixa}";
    public const string AdminOuEstoque = $"{Admin},{Estoque}";
}

/// <summary>
/// Tipos de movimentação de caixa.
/// </summary>
public static class TipoMovimentacaoCaixa
{
    public const string Venda        = "venda";
    public const string Cancelamento = "cancelamento";
    public const string Sangria      = "sangria";
    public const string Suprimento   = "suprimento";
}

/// <summary>
/// Tipos de movimentação de estoque.
/// </summary>
public static class TipoMovimentacaoEstoque
{
    public const string Entrada    = "entrada";
    public const string Saida      = "saida";
    public const string Venda      = "venda";
    public const string Ajuste     = "ajuste";
    public const string Inventario = "inventario";
    public const string Perda      = "perda";
}

/// <summary>
/// Tipos de desconto em uma venda.
/// </summary>
public static class TipoDesconto
{
    public const char Valor      = 'V';
    public const char Percentual = 'P';

    public static char Parse(string? tipo) =>
        tipo?.ToUpperInvariant() == "P" ? Percentual : Valor;
}
