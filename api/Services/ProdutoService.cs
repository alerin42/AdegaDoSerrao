using AdegaSerrao.Api.Data.Interfaces;
using AdegaSerrao.Api.Models.DTOs;
using AdegaSerrao.Api.Models.Entities;
using AdegaSerrao.Api.Services.Interfaces;

namespace AdegaSerrao.Api.Services;

public sealed class ProdutoService(IProdutoRepository produtoRepository) : IProdutoService
{
    public Task<IEnumerable<Produto>> GetAllAsync(int? categoriaId, bool apenasAtivos)
        => produtoRepository.GetAllAsync(categoriaId, apenasAtivos);

    public async Task<Produto> GetByIdAsync(int id)
        => await produtoRepository.GetByIdAsync(id)
           ?? throw new KeyNotFoundException($"Produto {id} não encontrado.");

    public Task<Produto?> GetByCodigoBarrasAsync(string codigo)
        => produtoRepository.GetByCodigoBarrasAsync(codigo);

    public Task<IEnumerable<Produto>> SearchAsync(string termo)
        => produtoRepository.SearchAsync(termo);

    public Task<IEnumerable<Produto>> GetEstoqueCriticoAsync()
        => produtoRepository.GetEstoqueCriticoAsync();

    public async Task<int> CreateAsync(CriarProdutoRequest req)
    {
        var novoProduto = new Produto
        {
            Nome          = req.Nome,
            CategoriaId   = req.CategoriaId,
            CodigoBarras  = req.CodigoBarras,
            PrecoVenda    = req.PrecoVenda,
            PrecoCusto    = req.PrecoCusto,
            EstoqueMinimo = req.EstoqueMinimo,
            Ativo         = true
        };
        return await produtoRepository.CreateAsync(novoProduto, req.EstoqueInicial);
    }

    public async Task UpdateAsync(int id, AtualizarProdutoRequest req)
    {
        var produto = await produtoRepository.GetByIdAsync(id)
            ?? throw new KeyNotFoundException($"Produto {id} não encontrado.");

        AplicarAlteracoes(produto, req);
        await produtoRepository.UpdateAsync(produto);
    }

    private static void AplicarAlteracoes(Produto produto, AtualizarProdutoRequest req)
    {
        if (req.Nome          is not null) produto.Nome          = req.Nome;
        if (req.CategoriaId   is not null) produto.CategoriaId   = req.CategoriaId.Value;
        if (req.CodigoBarras  is not null) produto.CodigoBarras  = req.CodigoBarras;
        if (req.PrecoVenda    is not null) produto.PrecoVenda    = req.PrecoVenda.Value;
        if (req.PrecoCusto    is not null) produto.PrecoCusto    = req.PrecoCusto.Value;
        if (req.EstoqueMinimo is not null) produto.EstoqueMinimo = req.EstoqueMinimo.Value;
        if (req.Ativo         is not null) produto.Ativo         = req.Ativo.Value;
    }
}
