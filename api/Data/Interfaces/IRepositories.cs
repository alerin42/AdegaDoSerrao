using AdegaSerrao.Api.Models.Entities;
using AdegaSerrao.Api.Models.DTOs;

namespace AdegaSerrao.Api.Data.Interfaces;

public interface IUsuarioRepository
{
    Task<IEnumerable<Usuario>> GetAllAsync();
    Task<Usuario?>             GetByIdAsync(int id);
    Task<Usuario?>             GetByApelidoAsync(string apelido);
    Task<int>                  CreateAsync(Usuario u);
    Task                       UpdateAsync(Usuario u);
    Task                       DeleteAsync(int id);
}

public interface ICategoriaRepository
{
    Task<IEnumerable<Categoria>> GetAllAsync();
    Task<Categoria?>             GetByIdAsync(int id);
    Task<int>                    CreateAsync(Categoria c);
    Task                         UpdateAsync(Categoria c);
    Task                         DeleteAsync(int id);
    Task<bool>                   HasProdutosAsync(int categoriaId);
}

public interface IProdutoRepository
{
    Task<IEnumerable<Produto>> GetAllAsync(int? categoriaId, bool apenasAtivos);
    Task<Produto?>             GetByIdAsync(int id);
    Task<Produto?>             GetByCodigoBarrasAsync(string codigo);
    Task<IEnumerable<Produto>> SearchAsync(string termo);
    Task<IEnumerable<Produto>> GetEstoqueCriticoAsync();
    Task<int>                  CreateAsync(Produto p, int estoqueInicial);
    Task                       UpdateAsync(Produto p);
}

public interface ICaixaRepository
{
    Task<Caixa?>                       GetByIdAsync(int id);
    Task<Caixa?>                       GetAbertoAsync(int usuarioId);
    Task<int>                          AbrirAsync(int usuarioId, string numeroCaixa, decimal fundoTroco);
    Task                               FecharAsync(int caixaId, decimal saldoFisico, string? observacao);
    Task                               MovimentarAsync(int caixaId, int usuarioId, string tipo, decimal valor, string? descricao);
    Task<IEnumerable<MovimentacaoCaixa>> GetMovimentacoesAsync(int caixaId);
}

public interface IVendaRepository
{
    Task<Venda?>             GetByIdAsync(int id);
    Task<IEnumerable<Venda>> GetByCaixaAsync(int caixaId);
    Task<IEnumerable<Venda>> GetByPeriodoAsync(DateTime de, DateTime ate);
    Task<IEnumerable<Venda>> GetParaCsvAsync(int? caixaId, DateTime? de, DateTime? ate);
    Task<int>                FinalizarAsync(int caixaId, int usuarioId, FinalizarVendaRequest req, int formaPagamentoId);
    Task                     CancelarAsync(int vendaId);
}

public interface IFormaPagamentoRepository
{
    Task<IEnumerable<FormaPagamento>> GetAllAsync();
    Task<FormaPagamento?>             GetByIdAsync(int id);
    Task<FormaPagamento?>             GetByCodigoAsync(string codigo);
}

public interface IEstoqueRepository
{
    Task                                   EntradaAsync(int usuarioId, int produtoId, int quantidade, decimal? precoCusto, string? notaFiscal, string? motivo);
    Task                                   AjusteAsync(int usuarioId, int produtoId, string tipo, int quantidade, string? motivo);
    Task<IEnumerable<MovimentacaoEstoque>> GetMovimentacoesAsync(int? produtoId, int top);
}
