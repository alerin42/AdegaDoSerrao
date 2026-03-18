namespace AdegaSerrao.Api.Models.Entities;

public class Usuario
{
    public int    UsuarioId  { get; set; }
    public string Nome       { get; set; } = "";
    public string Apelido    { get; set; } = "";
    public string Emoji      { get; set; } = "👤";
    public string Perfil     { get; set; } = "caixa"; // admin | caixa | estoque
    public string SenhaHash  { get; set; } = "";
    public bool   Ativo      { get; set; } = true;
    public DateTime CriadoEm { get; set; }
}

public class Categoria
{
    public int     CategoriaId { get; set; }
    public string  Nome        { get; set; } = "";
    public string  Icone       { get; set; } = "📦";
    public string? Cor         { get; set; }
    public bool    Ativo       { get; set; } = true;
}

public class Produto
{
    public int      ProdutoId    { get; set; }
    public string   Nome         { get; set; } = "";
    public int      CategoriaId  { get; set; }
    public string   CategoriaNome { get; set; } = "";
    public string?  CodigoBarras  { get; set; }
    public decimal  PrecoVenda   { get; set; }
    public decimal  PrecoCusto   { get; set; }
    public int      EstoqueAtual { get; set; }
    public int      EstoqueMinimo { get; set; }
    public bool     Ativo        { get; set; } = true;
    public DateTime CriadoEm    { get; set; }
}

public class Caixa
{
    public int      CaixaId      { get; set; }
    public int      UsuarioId    { get; set; }
    public string   NumeroCaixa  { get; set; } = "001";
    public decimal  FundoTroco   { get; set; }
    public decimal  SaldoFisico  { get; set; }
    public string   Status       { get; set; } = "aberto"; // aberto | fechado
    public DateTime AberturaEm   { get; set; }
    public DateTime? FechamentoEm { get; set; }
    public string?  Observacao   { get; set; }
}

public class FormaPagamento
{
    public int    FormaPagamentoId { get; set; }
    public string Descricao        { get; set; } = "";
    public string Codigo           { get; set; } = ""; // dinheiro | pix | credito | debito
    public bool   Ativo            { get; set; } = true;
}

public class Venda
{
    public int      VendaId          { get; set; }
    public int      CaixaId          { get; set; }
    public int      UsuarioId        { get; set; }
    public int      FormaPagamentoId  { get; set; }
    public int      NumeroVenda       { get; set; }
    public decimal  Subtotal          { get; set; }
    public decimal  Desconto          { get; set; }
    public char     TipoDesconto      { get; set; } = 'V'; // V=valor P=percentual
    public decimal  Total             { get; set; }
    public decimal  ValorRecebido     { get; set; }
    public decimal  Troco             { get; set; }
    public string   Status            { get; set; } = "concluida"; // concluida | cancelada
    public string?  Observacao        { get; set; }
    public DateTime CriadaEm          { get; set; }
    // Joins
    public string   FormaPagamento    { get; set; } = "";
    public string   OperadorApelido   { get; set; } = "";
    public List<VendaItem> Itens      { get; set; } = [];
}

public class VendaItem
{
    public int     VendaItemId   { get; set; }
    public int     VendaId       { get; set; }
    public int     ProdutoId     { get; set; }
    public string  NomeProduto   { get; set; } = "";
    public string? CodigoBarras  { get; set; }
    public int     Quantidade    { get; set; }
    public decimal PrecoUnitario { get; set; }
    public decimal PrecoCusto    { get; set; }
    public decimal Desconto      { get; set; }
    public decimal Total         { get; set; }
}

public class MovimentacaoCaixa
{
    public int      MovimentacaoId  { get; set; }
    public int      CaixaId         { get; set; }
    public int      UsuarioId       { get; set; }
    public string   Tipo            { get; set; } = ""; // sangria | suprimento | venda | cancelamento
    public decimal  Valor           { get; set; }
    public string?  Descricao       { get; set; }
    public int?     VendaId         { get; set; }
    public DateTime CriadaEm        { get; set; }
    public string   UsuarioApelido  { get; set; } = "";
}

public class MovimentacaoEstoque
{
    public int      MovimentacaoId { get; set; }
    public int      ProdutoId      { get; set; }
    public string   NomeProduto    { get; set; } = "";
    public int      UsuarioId      { get; set; }
    public string   Tipo           { get; set; } = ""; // entrada | saida | ajuste | inventario | perda | venda
    public int      Quantidade     { get; set; }
    public int      EstoqueAntes   { get; set; }
    public int      EstoqueDepois  { get; set; }
    public string?  Motivo         { get; set; }
    public string?  NotaFiscal     { get; set; }
    public decimal? PrecoCusto     { get; set; }
    public DateTime CriadaEm      { get; set; }
}
