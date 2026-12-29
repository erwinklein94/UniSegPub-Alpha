# Painel do administrador

Três telas com o mesmo login: **Visão geral** (`admin.html`), **Google Analytics**
(`admin-google-analytics.html`) e **Produtos** (`admin-produtos.html`).

## Login

`js/pages/admin-sessao.js` cuida da entrada nas três telas. Depois de um tempo sem visitas, o relógio do
servidor de dados pode atrasar e ele recusa, por alguns segundos, um login recém-feito (401 `PGRST303`,
“JWT issued at future”, corrigido no PostgREST 14.18). `pedir()` repete o pedido por até 14 segundos; só o login
vencido (`JWT expired`) devolve a pessoa à tela de entrada. Cada falha tem uma frase própria e, quando ajuda,
um código entre parênteses: peça esse código antes de procurar a causa.

## De onde vem cada número

| Na tela | Fonte | Observação |
| --- | --- | --- |
| Visitas, páginas, origem, horário | tabela `acessos` do Supabase | gravada por `js/ui/analytics.js` |
| Cliques em produtos | a mesma tabela, com `pagina` começando por `clique/` | contados desde 28/12/2026 |
| Nome dos produtos | catálogo `UNISEGPUB_PRODUTOS` | sem o catálogo, aparece o código |
| Comissão e vendas | função `hotmart-integration` | só o que a Hotmart avisou depois da conexão |
| Concursos no site | `data/concursos/destaques.json` | mesma regra de 14 dias dos cartões públicos |
| Aba Google Analytics | função `google-analytics` | duas consultas: o período e o período anterior |

Só entra na conta quem aceitou os cookies de análise. O navegador em que o administrador
entrou fica de fora (`usp_nao_contar`).

## Cliques em produtos

Cada clique em link de afiliado grava uma linha: `pagina` é `clique/` mais o código do
produto (`hotmart:…`, `shopee:…` ou `loja:…`), e `referencia` é a página e o lugar do clique,
como `artigos/concurso-pmmg.html#oferta_guia`. O endereço da loja e o código de afiliado não
são gravados. Clique não confirma compra.

- `separarCliques` tira essas linhas antes de somar visitas. Quem consultar a tabela por fora,
  inclusive pelas visões `acessos_por_*`, precisa ignorar `pagina like 'clique/%'`.
- Antes do primeiro dia de contagem o painel mostra “—”, nunca zero.
- `idProduto` tem de dar o mesmo código que `js/ui/analytics.js`; há teste para isso.
- Lugar novo de anúncio ganha nome em `LUGARES_CLIQUE`.

## Código

- `admin-analytics.js`: contas, nomes das páginas, leitura paginada e planilha.
- `admin-resumo.js`: frases de “O que os números dizem” e situação dos concursos. Com menos de
  10 visitas não anuncia subida nem queda; diferença abaixo de 5% aparece como estável.
- `admin-graficos.js`: linha, colunas e barras em SVG, sem biblioteca.
- `admin.js`, `admin-google-analytics.js`, `admin-produtos.js`: uma tela cada.

Página nova em `artigos/` ganha nome sozinha (`concurso-pmmg.html` vira “Concurso PMMG”).
Exceções ficam em `TITULOS_PAGINAS`.

Os módulos se importam com `?v=`. Ao mudar um deles, troque a versão em **todos** os lugares:
versões diferentes carregam o módulo duas vezes. O teste acusa.

## Testes

`npm run test:admin` cobre contas, frases, produtos, cliques e se todo `id` usado pelo código
existe na tela.
