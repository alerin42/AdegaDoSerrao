-- ============================================================
--  ADEGA DO SERRÃO — SQL SERVER 2022 EXPRESS
--  Instância : SQLEXPRESS2022
--  Usuário   : serrao
--  Banco     : AdegaSerrao
-- ============================================================
-- Execute este script conectado como SA ou sysadmin primeiro
-- para criar o banco e o login. Depois execute as tabelas.
-- ============================================================

-- ─────────────────────────────────────────────────────────────
--  1. CRIAR LOGIN E BANCO DE DADOS
-- ─────────────────────────────────────────────────────────────

USE master;
GO

-- Login SQL Server
IF NOT EXISTS (SELECT 1 FROM sys.server_principals WHERE name = 'serrao')
BEGIN
    -- V10 NOTA: substitua 'Adega@Serrao#2025!' por senha forte gerada aleatoriamente
    CREATE LOGIN serrao WITH PASSWORD = 'Adega@Serrao#2025!',
        DEFAULT_DATABASE = AdegaSerrao,
        CHECK_EXPIRATION = OFF,
        CHECK_POLICY = OFF;
    PRINT 'Login de aplicação criado.';
END
ELSE
    PRINT 'Login [serrao] já existe.';
GO

-- Banco de dados
IF NOT EXISTS (SELECT 1 FROM sys.databases WHERE name = 'AdegaSerrao')
BEGIN
    CREATE DATABASE AdegaSerrao
        COLLATE Latin1_General_CI_AI;
    PRINT 'Banco [AdegaSerrao] criado.';
END
ELSE
    PRINT 'Banco [AdegaSerrao] já existe.';
GO

USE AdegaSerrao;
GO

-- Usuário de banco mapeado ao login
IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = 'serrao')
BEGIN
    CREATE USER serrao FOR LOGIN serrao;
    -- V08 FIX: Privilégio mínimo — apenas permissões necessárias, NUNCA db_owner
    GRANT SELECT, INSERT, UPDATE, DELETE ON SCHEMA::adega TO serrao;
    GRANT EXECUTE ON SCHEMA::adega TO serrao;
    PRINT 'Usuário [serrao] criado com privilégios mínimos no schema adega.';
END
GO

-- ─────────────────────────────────────────────────────────────
--  2. SCHEMA
-- ─────────────────────────────────────────────────────────────

IF NOT EXISTS (SELECT 1 FROM sys.schemas WHERE name = 'adega')
BEGIN
    EXEC('CREATE SCHEMA adega');
    PRINT 'Schema [adega] criado.';
END
GO

-- ─────────────────────────────────────────────────────────────
--  3. TABELAS
-- ─────────────────────────────────────────────────────────────

-- ══ 3.1 USUÁRIOS DO SISTEMA ══════════════════════════════════
IF OBJECT_ID('adega.Usuarios', 'U') IS NULL
BEGIN
    CREATE TABLE adega.Usuarios (
        UsuarioId       INT             NOT NULL IDENTITY(1,1),
        Nome            NVARCHAR(80)    NOT NULL,
        Apelido         NVARCHAR(40)    NOT NULL,
        Emoji           NVARCHAR(4)     NOT NULL DEFAULT '👤',
        Perfil          NVARCHAR(20)    NOT NULL DEFAULT 'caixa'   -- admin | caixa | estoque
                        CHECK (Perfil IN ('admin','caixa','estoque')),
        SenhaHash       NVARCHAR(256)   NOT NULL,               -- Argon2id (m=65536,t=3,p=1) — nunca armazena texto plano
        Ativo           BIT             NOT NULL DEFAULT 1,
        UltimoAcesso    DATETIME2       NULL,
        CriadoEm        DATETIME2       NOT NULL DEFAULT GETDATE(),
        AlteradoEm      DATETIME2       NOT NULL DEFAULT GETDATE(),

        CONSTRAINT PK_Usuarios PRIMARY KEY (UsuarioId)
    );
    PRINT 'Tabela adega.Usuarios criada.';
END
GO

-- ══ 3.2 CATEGORIAS ═══════════════════════════════════════════
IF OBJECT_ID('adega.Categorias', 'U') IS NULL
BEGIN
    CREATE TABLE adega.Categorias (
        CategoriaId     INT             NOT NULL IDENTITY(1,1),
        Nome            NVARCHAR(60)    NOT NULL,
        Icone           NVARCHAR(4)     NOT NULL DEFAULT '📦',
        Ativo           BIT             NOT NULL DEFAULT 1,

        CONSTRAINT PK_Categorias PRIMARY KEY (CategoriaId),
        CONSTRAINT UQ_Categorias_Nome UNIQUE (Nome)
    );
    PRINT 'Tabela adega.Categorias criada.';
END
GO

-- ══ 3.3 FORNECEDORES ═════════════════════════════════════════
IF OBJECT_ID('adega.Fornecedores', 'U') IS NULL
BEGIN
    CREATE TABLE adega.Fornecedores (
        FornecedorId    INT             NOT NULL IDENTITY(1,1),
        RazaoSocial     NVARCHAR(120)   NOT NULL,
        NomeFantasia    NVARCHAR(80)    NULL,
        CNPJ            CHAR(18)        NULL,
        Telefone        NVARCHAR(20)    NULL,
        Email           NVARCHAR(120)   NULL,
        Contato         NVARCHAR(80)    NULL,
        Ativo           BIT             NOT NULL DEFAULT 1,
        CriadoEm        DATETIME2       NOT NULL DEFAULT GETDATE(),

        CONSTRAINT PK_Fornecedores PRIMARY KEY (FornecedorId)
    );
    PRINT 'Tabela adega.Fornecedores criada.';
END
GO

-- ══ 3.4 PRODUTOS ═════════════════════════════════════════════
IF OBJECT_ID('adega.Produtos', 'U') IS NULL
BEGIN
    CREATE TABLE adega.Produtos (
        ProdutoId       INT             NOT NULL IDENTITY(1,1),
        CategoriaId     INT             NOT NULL,
        FornecedorId    INT             NULL,
        CodigoBarras    NVARCHAR(20)    NULL,
        Nome            NVARCHAR(120)   NOT NULL,
        Descricao       NVARCHAR(300)   NULL,
        PrecoVenda      DECIMAL(10,2)   NOT NULL DEFAULT 0,
        PrecoCusto      DECIMAL(10,2)   NOT NULL DEFAULT 0,
        EstoqueAtual    INT             NOT NULL DEFAULT 0,
        EstoqueMinimo   INT             NOT NULL DEFAULT 0,
        UnidadeMedida   NVARCHAR(10)    NOT NULL DEFAULT 'un',
        Ativo           BIT             NOT NULL DEFAULT 1,
        CriadoEm        DATETIME2       NOT NULL DEFAULT GETDATE(),
        AlteradoEm      DATETIME2       NOT NULL DEFAULT GETDATE(),

        CONSTRAINT PK_Produtos           PRIMARY KEY (ProdutoId),
        CONSTRAINT FK_Produtos_Categoria FOREIGN KEY (CategoriaId)  REFERENCES adega.Categorias  (CategoriaId),
        CONSTRAINT FK_Produtos_Fornecedor FOREIGN KEY (FornecedorId) REFERENCES adega.Fornecedores (FornecedorId),
        CONSTRAINT CK_Produtos_PrecoVenda CHECK (PrecoVenda >= 0),
        CONSTRAINT CK_Produtos_PrecoCusto CHECK (PrecoCusto >= 0),
        CONSTRAINT CK_Produtos_Estoque   CHECK (EstoqueAtual >= 0)
    );
    CREATE INDEX IX_Produtos_CodigoBarras ON adega.Produtos (CodigoBarras);
    CREATE INDEX IX_Produtos_Nome         ON adega.Produtos (Nome);
    PRINT 'Tabela adega.Produtos criada.';
END
GO

-- ══ 3.5 CAIXAS (abertura/fechamento) ═════════════════════════
IF OBJECT_ID('adega.Caixas', 'U') IS NULL
BEGIN
    CREATE TABLE adega.Caixas (
        CaixaId         INT             NOT NULL IDENTITY(1,1),
        UsuarioId       INT             NOT NULL,
        NumeroCaixa     NVARCHAR(10)    NOT NULL DEFAULT '01',
        FundoTroco      DECIMAL(10,2)   NOT NULL DEFAULT 0,
        TotalVendas     DECIMAL(10,2)   NOT NULL DEFAULT 0,
        TotalSangrias   DECIMAL(10,2)   NOT NULL DEFAULT 0,
        TotalSuprimentos DECIMAL(10,2)  NOT NULL DEFAULT 0,
        SaldoEsperado   DECIMAL(10,2)   NOT NULL DEFAULT 0,
        SaldoFisico     DECIMAL(10,2)   NULL,
        Diferenca       DECIMAL(10,2)   NULL,
        AbertoEm        DATETIME2       NOT NULL DEFAULT GETDATE(),
        FechadoEm       DATETIME2       NULL,
        Status          NVARCHAR(10)    NOT NULL DEFAULT 'aberto'  -- aberto | fechado
                        CHECK (Status IN ('aberto','fechado')),
        Observacao      NVARCHAR(300)   NULL,

        CONSTRAINT PK_Caixas           PRIMARY KEY (CaixaId),
        CONSTRAINT FK_Caixas_Usuario   FOREIGN KEY (UsuarioId) REFERENCES adega.Usuarios (UsuarioId)
    );
    PRINT 'Tabela adega.Caixas criada.';
END
GO

-- ══ 3.6 FORMAS DE PAGAMENTO ══════════════════════════════════
IF OBJECT_ID('adega.FormasPagamento', 'U') IS NULL
BEGIN
    CREATE TABLE adega.FormasPagamento (
        FormaPagamentoId INT            NOT NULL IDENTITY(1,1),
        Codigo           NVARCHAR(20)   NOT NULL,  -- dinheiro | pix | credito | debito | fiado
        Descricao        NVARCHAR(60)   NOT NULL,
        Icone            NVARCHAR(4)    NOT NULL DEFAULT '💳',
        AceitaTroco      BIT            NOT NULL DEFAULT 0,
        Ativo            BIT            NOT NULL DEFAULT 1,
        Ordem            INT            NOT NULL DEFAULT 0,

        CONSTRAINT PK_FormasPagamento       PRIMARY KEY (FormaPagamentoId),
        CONSTRAINT UQ_FormasPagamento_Codigo UNIQUE (Codigo)
    );
    PRINT 'Tabela adega.FormasPagamento criada.';
END
GO

-- ══ 3.7 VENDAS (cabeçalho) ═══════════════════════════════════
IF OBJECT_ID('adega.Vendas', 'U') IS NULL
BEGIN
    CREATE TABLE adega.Vendas (
        VendaId             INT             NOT NULL IDENTITY(1,1),
        CaixaId             INT             NOT NULL,
        UsuarioId           INT             NOT NULL,
        FormaPagamentoId    INT             NOT NULL,
        NumeroVenda         INT             NOT NULL,        -- sequencial do dia
        Subtotal            DECIMAL(10,2)   NOT NULL DEFAULT 0,
        Desconto            DECIMAL(10,2)   NOT NULL DEFAULT 0,
        TipoDesconto        CHAR(1)         NOT NULL DEFAULT 'V'  -- V=valor | P=percentual
                            CHECK (TipoDesconto IN ('V','P')),
        Total               DECIMAL(10,2)   NOT NULL DEFAULT 0,
        ValorRecebido       DECIMAL(10,2)   NOT NULL DEFAULT 0,
        Troco               DECIMAL(10,2)   NOT NULL DEFAULT 0,
        Status              NVARCHAR(15)    NOT NULL DEFAULT 'concluida' -- concluida | cancelada | suspensa
                            CHECK (Status IN ('concluida','cancelada','suspensa')),
        Observacao          NVARCHAR(300)   NULL,
        CriadaEm            DATETIME2       NOT NULL DEFAULT GETDATE(),
        AlteradaEm          DATETIME2       NOT NULL DEFAULT GETDATE(),

        CONSTRAINT PK_Vendas                   PRIMARY KEY (VendaId),
        CONSTRAINT FK_Vendas_Caixa             FOREIGN KEY (CaixaId)           REFERENCES adega.Caixas          (CaixaId),
        CONSTRAINT FK_Vendas_Usuario           FOREIGN KEY (UsuarioId)         REFERENCES adega.Usuarios        (UsuarioId),
        CONSTRAINT FK_Vendas_FormaPagamento    FOREIGN KEY (FormaPagamentoId)  REFERENCES adega.FormasPagamento (FormaPagamentoId),
        CONSTRAINT CK_Vendas_Total             CHECK (Total >= 0),
        CONSTRAINT CK_Vendas_ValorRecebido     CHECK (ValorRecebido >= 0),
        CONSTRAINT CK_Vendas_Troco             CHECK (Troco >= 0)
    );
    CREATE INDEX IX_Vendas_CaixaId  ON adega.Vendas (CaixaId);
    CREATE INDEX IX_Vendas_CriadaEm ON adega.Vendas (CriadaEm);
    PRINT 'Tabela adega.Vendas criada.';
END
GO

-- ══ 3.8 ITENS DA VENDA ═══════════════════════════════════════
IF OBJECT_ID('adega.VendaItens', 'U') IS NULL
BEGIN
    CREATE TABLE adega.VendaItens (
        VendaItemId     INT             NOT NULL IDENTITY(1,1),
        VendaId         INT             NOT NULL,
        ProdutoId       INT             NOT NULL,
        NomeProduto     NVARCHAR(120)   NOT NULL,   -- snapshot no momento da venda
        CodigoBarras    NVARCHAR(20)    NULL,
        Quantidade      INT             NOT NULL DEFAULT 1,
        PrecoUnitario   DECIMAL(10,2)   NOT NULL,
        PrecoCusto      DECIMAL(10,2)   NOT NULL DEFAULT 0,
        Desconto        DECIMAL(10,2)   NOT NULL DEFAULT 0,
        Total           DECIMAL(10,2)   NOT NULL,

        CONSTRAINT PK_VendaItens         PRIMARY KEY (VendaItemId),
        CONSTRAINT FK_VendaItens_Venda   FOREIGN KEY (VendaId)   REFERENCES adega.Vendas   (VendaId) ON DELETE CASCADE,
        CONSTRAINT FK_VendaItens_Produto FOREIGN KEY (ProdutoId) REFERENCES adega.Produtos (ProdutoId),
        CONSTRAINT CK_VendaItens_Qtd     CHECK (Quantidade > 0),
        CONSTRAINT CK_VendaItens_Total   CHECK (Total >= 0)
    );
    CREATE INDEX IX_VendaItens_VendaId   ON adega.VendaItens (VendaId);
    CREATE INDEX IX_VendaItens_ProdutoId ON adega.VendaItens (ProdutoId);
    PRINT 'Tabela adega.VendaItens criada.';
END
GO

-- ══ 3.9 MOVIMENTAÇÕES DE CAIXA ═══════════════════════════════
IF OBJECT_ID('adega.MovimentacoesCaixa', 'U') IS NULL
BEGIN
    CREATE TABLE adega.MovimentacoesCaixa (
        MovimentacaoId  INT             NOT NULL IDENTITY(1,1),
        CaixaId         INT             NOT NULL,
        UsuarioId       INT             NOT NULL,
        Tipo            NVARCHAR(15)    NOT NULL  -- abertura | sangria | suprimento | venda | cancelamento
                        CHECK (Tipo IN ('abertura','sangria','suprimento','venda','cancelamento')),
        Valor           DECIMAL(10,2)   NOT NULL,
        Descricao       NVARCHAR(200)   NULL,
        VendaId         INT             NULL,  -- referência opcional à venda
        CriadaEm        DATETIME2       NOT NULL DEFAULT GETDATE(),

        CONSTRAINT PK_MovimentacoesCaixa        PRIMARY KEY (MovimentacaoId),
        CONSTRAINT FK_MovCaixa_Caixa            FOREIGN KEY (CaixaId)   REFERENCES adega.Caixas   (CaixaId),
        CONSTRAINT FK_MovCaixa_Usuario          FOREIGN KEY (UsuarioId) REFERENCES adega.Usuarios (UsuarioId),
        CONSTRAINT FK_MovCaixa_Venda            FOREIGN KEY (VendaId)   REFERENCES adega.Vendas   (VendaId)
    );
    CREATE INDEX IX_MovCaixa_CaixaId  ON adega.MovimentacoesCaixa (CaixaId);
    CREATE INDEX IX_MovCaixa_CriadaEm ON adega.MovimentacoesCaixa (CriadaEm);
    PRINT 'Tabela adega.MovimentacoesCaixa criada.';
END
GO

-- ══ 3.10 MOVIMENTAÇÕES DE ESTOQUE ════════════════════════════
IF OBJECT_ID('adega.MovimentacoesEstoque', 'U') IS NULL
BEGIN
    CREATE TABLE adega.MovimentacoesEstoque (
        MovEstoqueId    INT             NOT NULL IDENTITY(1,1),
        ProdutoId       INT             NOT NULL,
        UsuarioId       INT             NOT NULL,
        Tipo            NVARCHAR(15)    NOT NULL  -- entrada | saida | ajuste | inventario | perda
                        CHECK (Tipo IN ('entrada','saida','ajuste','inventario','perda')),
        Quantidade      INT             NOT NULL,
        QuantidadeAntes INT             NOT NULL DEFAULT 0,
        QuantidadeApos  INT             NOT NULL DEFAULT 0,
        PrecoCusto      DECIMAL(10,2)   NULL,
        NotaFiscal      NVARCHAR(60)    NULL,
        VendaId         INT             NULL,
        Motivo          NVARCHAR(200)   NULL,
        CriadaEm        DATETIME2       NOT NULL DEFAULT GETDATE(),

        CONSTRAINT PK_MovEstoque             PRIMARY KEY (MovEstoqueId),
        CONSTRAINT FK_MovEstoque_Produto     FOREIGN KEY (ProdutoId) REFERENCES adega.Produtos (ProdutoId),
        CONSTRAINT FK_MovEstoque_Usuario     FOREIGN KEY (UsuarioId) REFERENCES adega.Usuarios (UsuarioId),
        CONSTRAINT FK_MovEstoque_Venda       FOREIGN KEY (VendaId)   REFERENCES adega.Vendas   (VendaId)
    );
    CREATE INDEX IX_MovEstoque_ProdutoId ON adega.MovimentacoesEstoque (ProdutoId);
    CREATE INDEX IX_MovEstoque_CriadaEm  ON adega.MovimentacoesEstoque (CriadaEm);
    PRINT 'Tabela adega.MovimentacoesEstoque criada.';
END
GO

-- ══ 3.11 PEDIDOS DE COMPRA ═══════════════════════════════════
IF OBJECT_ID('adega.PedidosCompra', 'U') IS NULL
BEGIN
    CREATE TABLE adega.PedidosCompra (
        PedidoId        INT             NOT NULL IDENTITY(1,1),
        FornecedorId    INT             NULL,
        UsuarioId       INT             NOT NULL,
        NumeroPedido    NVARCHAR(20)    NOT NULL,
        Status          NVARCHAR(15)    NOT NULL DEFAULT 'pendente'  -- pendente | transito | recebido | cancelado
                        CHECK (Status IN ('pendente','transito','recebido','cancelado')),
        Total           DECIMAL(10,2)   NOT NULL DEFAULT 0,
        NotaFiscal      NVARCHAR(60)    NULL,
        DataPedido      DATE            NOT NULL DEFAULT CAST(GETDATE() AS DATE),
        DataPrevisao    DATE            NULL,
        DataRecebimento DATE            NULL,
        Observacao      NVARCHAR(300)   NULL,
        CriadoEm        DATETIME2       NOT NULL DEFAULT GETDATE(),

        CONSTRAINT PK_PedidosCompra           PRIMARY KEY (PedidoId),
        CONSTRAINT FK_PedidosCompra_Fornecedor FOREIGN KEY (FornecedorId) REFERENCES adega.Fornecedores (FornecedorId),
        CONSTRAINT FK_PedidosCompra_Usuario    FOREIGN KEY (UsuarioId)    REFERENCES adega.Usuarios     (UsuarioId)
    );
    PRINT 'Tabela adega.PedidosCompra criada.';
END
GO

-- ══ 3.12 ITENS DO PEDIDO DE COMPRA ═══════════════════════════
IF OBJECT_ID('adega.PedidoCompraItens', 'U') IS NULL
BEGIN
    CREATE TABLE adega.PedidoCompraItens (
        PedidoItemId    INT             NOT NULL IDENTITY(1,1),
        PedidoId        INT             NOT NULL,
        ProdutoId       INT             NOT NULL,
        Quantidade      INT             NOT NULL DEFAULT 1,
        PrecoCusto      DECIMAL(10,2)   NOT NULL DEFAULT 0,
        Total           DECIMAL(10,2)   NOT NULL DEFAULT 0,

        CONSTRAINT PK_PedidoCompraItens          PRIMARY KEY (PedidoItemId),
        CONSTRAINT FK_PedCompraItens_Pedido       FOREIGN KEY (PedidoId)  REFERENCES adega.PedidosCompra (PedidoId) ON DELETE CASCADE,
        CONSTRAINT FK_PedCompraItens_Produto      FOREIGN KEY (ProdutoId) REFERENCES adega.Produtos      (ProdutoId)
    );
    PRINT 'Tabela adega.PedidoCompraItens criada.';
END
GO

-- ─────────────────────────────────────────────────────────────
--  4. VIEWS ÚTEIS
-- ─────────────────────────────────────────────────────────────

-- ══ 4.1 Resumo de vendas por dia ═════════════════════════════
CREATE OR ALTER VIEW adega.vw_VendasPorDia AS
SELECT
    CAST(v.CriadaEm AS DATE)    AS Data,
    COUNT(v.VendaId)            AS TotalVendas,
    SUM(v.Total)                AS TotalValor,
    AVG(v.Total)                AS TicketMedio,
    SUM(v.Desconto)             AS TotalDescontos,
    fp.Descricao                AS FormaPagamento,
    COUNT(*)                    AS QtdPorForma
FROM adega.Vendas v
INNER JOIN adega.FormasPagamento fp ON fp.FormaPagamentoId = v.FormaPagamentoId
WHERE v.Status = 'concluida'
GROUP BY CAST(v.CriadaEm AS DATE), fp.Descricao;
GO

-- ══ 4.2 Saldo do caixa aberto ════════════════════════════════
CREATE OR ALTER VIEW adega.vw_CaixaAberto AS
SELECT
    c.CaixaId,
    c.NumeroCaixa,
    u.Apelido           AS Operador,
    u.Emoji,
    c.FundoTroco,
    c.TotalVendas,
    c.TotalSangrias,
    c.TotalSuprimentos,
    c.SaldoEsperado,
    c.AbertoEm,
    DATEDIFF(MINUTE, c.AbertoEm, GETDATE()) AS MinutosAberto
FROM adega.Caixas c
INNER JOIN adega.Usuarios u ON u.UsuarioId = c.UsuarioId
WHERE c.Status = 'aberto';
GO

-- ══ 4.3 Top produtos vendidos ════════════════════════════════
CREATE OR ALTER VIEW adega.vw_TopProdutos AS
SELECT TOP 20
    p.ProdutoId,
    p.Nome,
    p.CodigoBarras,
    cat.Nome            AS Categoria,
    SUM(vi.Quantidade)  AS TotalVendido,
    SUM(vi.Total)       AS TotalReceita,
    SUM(vi.Quantidade * vi.PrecoCusto) AS TotalCusto,
    SUM(vi.Total) - SUM(vi.Quantidade * vi.PrecoCusto) AS LucroBruto
FROM adega.VendaItens vi
INNER JOIN adega.Produtos p    ON p.ProdutoId    = vi.ProdutoId
INNER JOIN adega.Categorias cat ON cat.CategoriaId = p.CategoriaId
INNER JOIN adega.Vendas v      ON v.VendaId      = vi.VendaId
WHERE v.Status = 'concluida'
GROUP BY p.ProdutoId, p.Nome, p.CodigoBarras, cat.Nome
ORDER BY TotalVendido DESC;
GO

-- ══ 4.4 Estoque crítico ══════════════════════════════════════
CREATE OR ALTER VIEW adega.vw_EstoqueCritico AS
SELECT
    p.ProdutoId,
    p.Nome,
    p.CodigoBarras,
    cat.Nome            AS Categoria,
    p.EstoqueAtual,
    p.EstoqueMinimo,
    p.PrecoVenda,
    p.PrecoCusto,
    CASE
        WHEN p.EstoqueAtual = 0          THEN 'zerado'
        WHEN p.EstoqueAtual < p.EstoqueMinimo THEN 'critico'
        WHEN p.EstoqueAtual < p.EstoqueMinimo * 1.5 THEN 'baixo'
        ELSE 'ok'
    END AS StatusEstoque
FROM adega.Produtos p
INNER JOIN adega.Categorias cat ON cat.CategoriaId = p.CategoriaId
WHERE p.Ativo = 1
  AND p.EstoqueAtual <= p.EstoqueMinimo;
GO

-- ══ 4.5 DRE simplificado por mês ═════════════════════════════
CREATE OR ALTER VIEW adega.vw_DRE_Mensal AS
SELECT
    YEAR(v.CriadaEm)    AS Ano,
    MONTH(v.CriadaEm)   AS Mes,
    SUM(v.Total)                                        AS Receita,
    SUM(vi_custo.TotalCusto)                            AS CMV,
    SUM(v.Total) - SUM(vi_custo.TotalCusto)             AS LucroBruto,
    COUNT(DISTINCT v.VendaId)                           AS NumeroVendas,
    AVG(v.Total)                                        AS TicketMedio
FROM adega.Vendas v
INNER JOIN (
    SELECT VendaId, SUM(Quantidade * PrecoCusto) AS TotalCusto
    FROM adega.VendaItens
    GROUP BY VendaId
) vi_custo ON vi_custo.VendaId = v.VendaId
WHERE v.Status = 'concluida'
GROUP BY YEAR(v.CriadaEm), MONTH(v.CriadaEm);
GO

-- ─────────────────────────────────────────────────────────────
--  5. STORED PROCEDURES
-- ─────────────────────────────────────────────────────────────

-- ══ 5.1 Abrir Caixa ══════════════════════════════════════════
CREATE OR ALTER PROCEDURE adega.sp_AbrirCaixa
    @UsuarioId      INT,
    @NumeroCaixa    NVARCHAR(10)  = '01',
    @FundoTroco     DECIMAL(10,2) = 0,
    @CaixaId        INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        -- verifica se já tem caixa aberto para este usuário
        IF EXISTS (SELECT 1 FROM adega.Caixas WHERE UsuarioId = @UsuarioId AND Status = 'aberto')
        BEGIN
            RAISERROR('Já existe um caixa aberto para este operador.', 16, 1);
            RETURN;
        END

        INSERT INTO adega.Caixas (UsuarioId, NumeroCaixa, FundoTroco, SaldoEsperado)
        VALUES (@UsuarioId, @NumeroCaixa, @FundoTroco, @FundoTroco);

        SET @CaixaId = SCOPE_IDENTITY();

        -- movimentação de abertura
        INSERT INTO adega.MovimentacoesCaixa (CaixaId, UsuarioId, Tipo, Valor, Descricao)
        VALUES (@CaixaId, @UsuarioId, 'abertura', @FundoTroco, 'Abertura de caixa — fundo de troco');

        -- atualiza último acesso do usuário
        UPDATE adega.Usuarios SET UltimoAcesso = GETDATE() WHERE UsuarioId = @UsuarioId;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END;
GO

-- ══ 5.2 Finalizar Venda ══════════════════════════════════════
CREATE OR ALTER PROCEDURE adega.sp_FinalizarVenda
    @CaixaId            INT,
    @UsuarioId          INT,
    @FormaPagamentoId   INT,
    @Subtotal           DECIMAL(10,2),
    @Desconto           DECIMAL(10,2),
    @TipoDesconto       CHAR(1),          -- 'V' ou 'P'
    @Total              DECIMAL(10,2),
    @ValorRecebido      DECIMAL(10,2),
    @Troco              DECIMAL(10,2),
    @Itens              NVARCHAR(MAX),    -- JSON: [{ProdutoId,Nome,CodigoBarras,Qtd,PrecoUnit,PrecoCusto,Total}]
    @Observacao         NVARCHAR(300) = NULL,
    @VendaId            INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        BEGIN TRANSACTION;

        -- Número da venda (sequencial do dia)
        DECLARE @NumeroVenda INT;
        SELECT @NumeroVenda = ISNULL(MAX(NumeroVenda), 0) + 1
        FROM adega.Vendas
        WHERE CaixaId = @CaixaId
          AND CAST(CriadaEm AS DATE) = CAST(GETDATE() AS DATE);

        -- Inserir venda
        INSERT INTO adega.Vendas
            (CaixaId, UsuarioId, FormaPagamentoId, NumeroVenda,
             Subtotal, Desconto, TipoDesconto, Total,
             ValorRecebido, Troco, Observacao)
        VALUES
            (@CaixaId, @UsuarioId, @FormaPagamentoId, @NumeroVenda,
             @Subtotal, @Desconto, @TipoDesconto, @Total,
             @ValorRecebido, @Troco, @Observacao);

        SET @VendaId = SCOPE_IDENTITY();

        -- Inserir itens (parse JSON - SQL Server 2016+)
        INSERT INTO adega.VendaItens
            (VendaId, ProdutoId, NomeProduto, CodigoBarras, Quantidade,
             PrecoUnitario, PrecoCusto, Total)
        SELECT
            @VendaId,
            CAST(j.ProdutoId    AS INT),
            j.Nome,
            j.CodigoBarras,
            CAST(j.Qtd          AS INT),
            CAST(j.PrecoUnit    AS DECIMAL(10,2)),
            CAST(j.PrecoCusto   AS DECIMAL(10,2)),
            CAST(j.Total        AS DECIMAL(10,2))
        FROM OPENJSON(@Itens) WITH (
            ProdutoId       INT             '$.ProdutoId',
            Nome            NVARCHAR(120)   '$.Nome',
            CodigoBarras    NVARCHAR(20)    '$.CodigoBarras',
            Qtd             INT             '$.Qtd',
            PrecoUnit       DECIMAL(10,2)   '$.PrecoUnit',
            PrecoCusto      DECIMAL(10,2)   '$.PrecoCusto',
            Total           DECIMAL(10,2)   '$.Total'
        ) j;

        -- Baixar estoque
        UPDATE p
        SET
            p.EstoqueAtual = p.EstoqueAtual - vi.Quantidade,
            p.AlteradoEm   = GETDATE()
        FROM adega.Produtos p
        INNER JOIN adega.VendaItens vi ON vi.ProdutoId = p.ProdutoId
        WHERE vi.VendaId = @VendaId;

        -- Log movimentação de estoque
        INSERT INTO adega.MovimentacoesEstoque
            (ProdutoId, UsuarioId, Tipo, Quantidade,
             QuantidadeAntes, QuantidadeApos, PrecoCusto, VendaId, Motivo)
        SELECT
            vi.ProdutoId, @UsuarioId, 'saida', vi.Quantidade,
            p.EstoqueAtual + vi.Quantidade,
            p.EstoqueAtual,
            vi.PrecoCusto,
            @VendaId,
            'Venda #' + CAST(@NumeroVenda AS NVARCHAR)
        FROM adega.VendaItens vi
        INNER JOIN adega.Produtos p ON p.ProdutoId = vi.ProdutoId
        WHERE vi.VendaId = @VendaId;

        -- Atualizar totais do caixa
        UPDATE adega.Caixas
        SET
            TotalVendas   = TotalVendas + @Total,
            SaldoEsperado = SaldoEsperado + @Total - @Troco
        WHERE CaixaId = @CaixaId;

        -- Movimentação de caixa
        INSERT INTO adega.MovimentacoesCaixa
            (CaixaId, UsuarioId, Tipo, Valor, Descricao, VendaId)
        VALUES
            (@CaixaId, @UsuarioId, 'venda', @Total,
             'Venda #' + CAST(@NumeroVenda AS NVARCHAR) + ' — ' +
             (SELECT Descricao FROM adega.FormasPagamento WHERE FormaPagamentoId = @FormaPagamentoId),
             @VendaId);

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

-- ══ 5.3 Sangria / Suprimento ═════════════════════════════════
CREATE OR ALTER PROCEDURE adega.sp_MovimentarCaixa
    @CaixaId    INT,
    @UsuarioId  INT,
    @Tipo       NVARCHAR(15),   -- 'sangria' | 'suprimento'
    @Valor      DECIMAL(10,2),
    @Descricao  NVARCHAR(200) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        BEGIN TRANSACTION;

        IF @Tipo = 'sangria'
        BEGIN
            UPDATE adega.Caixas
            SET TotalSangrias  = TotalSangrias + @Valor,
                SaldoEsperado  = SaldoEsperado - @Valor
            WHERE CaixaId = @CaixaId;
        END
        ELSE IF @Tipo = 'suprimento'
        BEGIN
            UPDATE adega.Caixas
            SET TotalSuprimentos = TotalSuprimentos + @Valor,
                SaldoEsperado    = SaldoEsperado + @Valor
            WHERE CaixaId = @CaixaId;
        END

        INSERT INTO adega.MovimentacoesCaixa
            (CaixaId, UsuarioId, Tipo, Valor, Descricao)
        VALUES
            (@CaixaId, @UsuarioId, @Tipo, @Valor, @Descricao);

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

-- ══ 5.4 Fechar Caixa ═════════════════════════════════════════
CREATE OR ALTER PROCEDURE adega.sp_FecharCaixa
    @CaixaId        INT,
    @SaldoFisico    DECIMAL(10,2),
    @Observacao     NVARCHAR(300) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        UPDATE adega.Caixas
        SET
            Status      = 'fechado',
            SaldoFisico = @SaldoFisico,
            Diferenca   = @SaldoFisico - SaldoEsperado,
            FechadoEm   = GETDATE(),
            Observacao  = @Observacao
        WHERE CaixaId = @CaixaId;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END;
GO

-- ══ 5.5 Entrada de Estoque ═══════════════════════════════════
CREATE OR ALTER PROCEDURE adega.sp_EntradaEstoque
    @ProdutoId      INT,
    @UsuarioId      INT,
    @Quantidade     INT,
    @PrecoCusto     DECIMAL(10,2) = NULL,
    @NotaFiscal     NVARCHAR(60)  = NULL,
    @Motivo         NVARCHAR(200) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        BEGIN TRANSACTION;

        DECLARE @QteAntes INT;
        SELECT @QteAntes = EstoqueAtual FROM adega.Produtos WHERE ProdutoId = @ProdutoId;

        UPDATE adega.Produtos
        SET
            EstoqueAtual = EstoqueAtual + @Quantidade,
            PrecoCusto   = ISNULL(@PrecoCusto, PrecoCusto),
            AlteradoEm   = GETDATE()
        WHERE ProdutoId = @ProdutoId;

        INSERT INTO adega.MovimentacoesEstoque
            (ProdutoId, UsuarioId, Tipo, Quantidade,
             QuantidadeAntes, QuantidadeApos, PrecoCusto, NotaFiscal, Motivo)
        VALUES
            (@ProdutoId, @UsuarioId, 'entrada', @Quantidade,
             @QteAntes, @QteAntes + @Quantidade,
             @PrecoCusto, @NotaFiscal, @Motivo);

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

-- ══ 5.6 Autenticar Usuário ════════════════════════════════════
CREATE OR ALTER PROCEDURE adega.sp_AutenticarUsuario
    @Apelido        NVARCHAR(40),
    @Senha          NVARCHAR(256),
    @UsuarioId      INT OUTPUT,
    @Autenticado    BIT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET @Autenticado = 0;
    SET @UsuarioId   = NULL;

    -- Hash verificado pela API via Argon2id (Argon2IdHasher.cs)
    -- A API verifica com Argon2id — este campo armazena o hash completo (formato PHC)
    SELECT
        @UsuarioId   = UsuarioId,
        @Autenticado = 1
    FROM adega.Usuarios
    WHERE Apelido    = @Apelido
      AND SenhaHash  = @Senha       -- @Senha deve ser hash (BCrypt ou SHA-256), nunca plain text
      AND Ativo      = 1;

    IF @Autenticado = 1
        UPDATE adega.Usuarios SET UltimoAcesso = GETDATE() WHERE UsuarioId = @UsuarioId;
END;
GO

-- ─────────────────────────────────────────────────────────────
--  6. DADOS INICIAIS (SEED)
-- ─────────────────────────────────────────────────────────────

-- ══ Usuários padrão (Argon2id, senha inicial: mudar123) ══════════
-- IMPORTANTE: troque as senhas no primeiro acesso pelo módulo de Usuários
IF NOT EXISTS (SELECT 1 FROM adega.Usuarios WHERE Apelido = 'serrao')
BEGIN
    INSERT INTO adega.Usuarios (Nome, Apelido, Emoji, Perfil, SenhaHash, Ativo) VALUES
        -- Argon2id: m=65536,t=3,p=1 — senha: mudar123
        ('Serrão', 'serrao', N'🧔', 'admin',
         '$argon2id$v=19$m=65536,t=3,p=1$iRPP8Ux1/1uSOIa2E4Lopg$/hqapwM1V1/jYpcf92qGtwnsCHA3E9P/vkWGCAWmqjE', 1),
        ('Caixa 1', 'caixa1', N'💰', 'caixa',
         '$argon2id$v=19$m=65536,t=3,p=1$JgNc+F0Gdvs6CNNe5oRApw$AigugXSH6cWVqZ2HiYzGfRO/THJXKhkSW2+ZkszMQjE', 1),
        ('Estoque', 'estoque', N'📦', 'estoque',
         '$argon2id$v=19$m=65536,t=3,p=1$U1TYo5cY9L0qMWb7tr0P5A$5iWpBv+WCkA7C68TpPJJ/ELW9Ffp6B6tK0TWQzscVoA', 1);
    PRINT '*** 3 usuários padrão criados com senha: mudar123 — TROQUE NO PRIMEIRO ACESSO! ***';
END
GO

-- Categorias
IF NOT EXISTS (SELECT 1 FROM adega.Categorias)
BEGIN
    INSERT INTO adega.Categorias (Nome, Icone) VALUES
        ('Cerveja',      '🍺'),
        ('Destilado',    '🥃'),
        ('Vinho',        '🍷'),
        ('Refrigerante', '🥤'),
        ('Energético',   '⚡'),
        ('Água',         '💧'),
        ('Outros',       '📦');
    PRINT 'Categorias inseridas.';
END
GO

-- Formas de Pagamento
IF NOT EXISTS (SELECT 1 FROM adega.FormasPagamento)
BEGIN
    INSERT INTO adega.FormasPagamento (Codigo, Descricao, Icone, AceitaTroco, Ordem) VALUES
        ('dinheiro', 'Dinheiro',         '💵', 1, 1),
        ('pix',      'PIX',              '📱', 0, 2),
        ('credito',  'Cartão Crédito',   '💳', 0, 3),
        ('debito',   'Cartão Débito',    '💳', 0, 4),
        ('fiado',    'Fiado',            '📋', 0, 5);
    PRINT 'Formas de pagamento inseridas.';
END
GO

-- Fornecedor padrão
IF NOT EXISTS (SELECT 1 FROM adega.Fornecedores)
BEGIN
    INSERT INTO adega.Fornecedores (RazaoSocial, NomeFantasia) VALUES
        ('Ambev Distribuidora Ltda',    'Ambev Dist.'),
        ('Casa do Vinho SP Ltda',       'Casa do Vinho SP'),
        ('Distribuidora Norte Ltda',    'Dist. Norte'),
        ('Bacardi Brasil Ltda',         'Bacardi Brasil');
    PRINT 'Fornecedores inseridos.';
END
GO

-- Produtos (catálogo base da Adega do Serrão)
IF NOT EXISTS (SELECT 1 FROM adega.Produtos)
BEGIN
    DECLARE @CervId  INT = (SELECT CategoriaId FROM adega.Categorias WHERE Nome = 'Cerveja');
    DECLARE @DestId  INT = (SELECT CategoriaId FROM adega.Categorias WHERE Nome = 'Destilado');
    DECLARE @VinhId  INT = (SELECT CategoriaId FROM adega.Categorias WHERE Nome = 'Vinho');
    DECLARE @RefId   INT = (SELECT CategoriaId FROM adega.Categorias WHERE Nome = 'Refrigerante');
    DECLARE @EngId   INT = (SELECT CategoriaId FROM adega.Categorias WHERE Nome = 'Energético');
    DECLARE @AguaId  INT = (SELECT CategoriaId FROM adega.Categorias WHERE Nome = 'Água');
    DECLARE @OutId   INT = (SELECT CategoriaId FROM adega.Categorias WHERE Nome = 'Outros');

    INSERT INTO adega.Produtos (CategoriaId, CodigoBarras, Nome, PrecoVenda, PrecoCusto, EstoqueAtual, EstoqueMinimo) VALUES
        (@CervId, '7891991010856', 'Heineken Long Neck 330ml',      8.50,   4.20,  4,   24),
        (@CervId, '7891991020745', 'Heineken 600ml',                12.90,  6.80,  24,  12),
        (@CervId, '7891991020893', 'Skol Lata 350ml',               3.50,   1.80,  120, 48),
        (@CervId, '7891991023510', 'Budweiser Lata 350ml',          5.90,   2.90,  60,  24),
        (@CervId, '7891991030440', 'Stella Artois 550ml',           9.90,   5.10,  36,  12),
        (@CervId, '7891991040524', 'Corona Extra 330ml',            10.90,  5.60,  18,  12),
        (@DestId, '7312040017458', 'Vodka Absolut 1L',              89.90,  52.00, 22,  10),
        (@DestId, '7896024520184', 'Vodka Sky 1L',                  42.90,  24.00, 8,   12),
        (@DestId, '5000267023472', 'Whisky Black Label 1L',         189.90, 110.00,10,  6 ),
        (@DestId, '7896005200065', 'Cachaça 51 1L',                 18.90,  9.50,  30,  12),
        (@DestId, '5010327300108', 'Gin Tanqueray 750ml',           98.90,  58.00, 6,   4 ),
        (@VinhId, '7898024512094', 'Vinho Miolo Branco Seco 750ml', 44.90,  22.00, 15,  8 ),
        (@VinhId, '7898024518010', 'Vinho Suave Tinto 750ml',       28.90,  14.00, 6,   10),
        (@VinhId, '7891149106028', 'Espumante Chandon 750ml',       69.90,  38.00, 8,   4 ),
        (@RefId,  '7894900011715', 'Coca-Cola 2L',                  9.90,   5.50,  40,  12),
        (@EngId,  '9002490100070', 'Red Bull 250ml',                14.90,  8.20,  24,  12),
        (@AguaId, '7896001271659', 'Água Cristal s/Gás 500ml',     2.50,   1.10,  60,  24),
        (@OutId,  '7891234500018', 'Gelo 5kg',                      6.90,   2.50,  20,  10);

    PRINT '18 produtos inseridos.';
END
GO

-- ─────────────────────────────────────────────────────────────
--  7. CONFIGURAR STRING DE CONEXÃO (referência para .NET)
-- ─────────────────────────────────────────────────────────────
/*
  appsettings.json (ASP.NET Core):
  {
    "ConnectionStrings": {
      "AdegaSerrao": "Server=.\\SQLEXPRESS2022;Database=AdegaSerrao;User Id=serrao;Password=serrao;TrustServerCertificate=True;"
    }
  }

  web.config (.NET Framework):
  <connectionStrings>
    <add name="AdegaSerrao"
         connectionString="Server=.\SQLEXPRESS2022;Database=AdegaSerrao;User ID=serrao;Password=serrao;TrustServerCertificate=True;"
         providerName="System.Data.SqlClient" />
  </connectionStrings>

  Entity Framework Core (DbContext):
  options.UseSqlServer(Configuration.GetConnectionString("AdegaSerrao"));

  Dapper (exemplo):
  using var conn = new SqlConnection("Server=.\\SQLEXPRESS2022;Database=AdegaSerrao;User Id=serrao;Password=serrao;TrustServerCertificate=True;");
*/

-- ─────────────────────────────────────────────────────────────
--  8. VERIFICAÇÃO FINAL
-- ─────────────────────────────────────────────────────────────
SELECT
    s.name + '.' + t.name  AS Tabela,
    p.rows                  AS Registros
FROM sys.tables t
INNER JOIN sys.schemas s    ON s.schema_id = t.schema_id
INNER JOIN sys.partitions p ON p.object_id = t.object_id AND p.index_id <= 1
WHERE s.name = 'adega'
ORDER BY t.name;
GO

PRINT '============================================================';
PRINT ' Adega do Serrão — banco criado com sucesso!';
PRINT ' Servidor  : .\SQLEXPRESS2022';
PRINT ' Banco     : AdegaSerrao';
-- [M4 FIXED] PRINT com credencial removido
PRINT ' Tabelas   : 12  |  Views: 5  |  Procedures: 6';
PRINT '============================================================';
GO
