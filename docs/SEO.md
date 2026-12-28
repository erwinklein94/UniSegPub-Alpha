# Primeira etapa de SEO — 20/10/2026

## Objetivo e alterações

Facilitar o rastreamento das páginas públicas e tornar seus títulos mais claros para quem pesquisa por salários e concursos. A análise considerou a propriedade de domínio já verificada no Google Search Console e os arquivos publicados. Dados privados de desempenho e capturas ficam no relatório local em `output/seo-2026-10-20/`.

- Títulos, descrições e metadados de compartilhamento de início, remuneração e concursos passaram a descrever os assuntos consultados, preservando as URLs canônicas.
- Os guias de PCMG, PMMG e PMERJ receberam títulos e descrições alinhados às pesquisas observadas, mantendo as tabelas, fontes e limites documentais. Os modelos de geração preservam os ajustes.
- A página de remuneração passou a oferecer links HTML diretos para esses três guias, a lista de artigos e a explicação de como comparar remuneração. Esses caminhos funcionam sem executar o JavaScript das tabelas.
- O gerador do sitemap continua incluindo somente páginas públicas canônicas, com exclusão de `noindex` e duplicadas. `lastmod` usa o histórico Git e mudanças de dados versionados relevantes, em vez de datas de cópia dos arquivos. Registros auxiliares de monitoramento não atualizam a data da consulta. Sem histórico verificável, a data é omitida.
- O `robots.txt` permite que o Google leia o `noindex` das páginas administrativas. Essa regra controla a presença nas buscas; a autenticação dos dados continua sendo feita no servidor.
- O tipo Open Graph dos índices e diretórios foi corrigido para `website`; os guias continuam identificados como artigos. A data de modificação dos artigos usa a revisão registrada ou a edição efetivamente realizada.

## Verificação reproduzível

Na raiz do projeto, com Python 3 disponível:

```sh
python scripts/generate-sitemap.py
python scripts/test-seo.py
python scripts/audit-seo.py --check
python scripts/generate-sitemap.py --check
```

`audit-seo.py --json` fornece os títulos, descrições e canônicos de cada página, além de verificar links locais, JSON-LD, páginas sem entrada estática e a correspondência entre sitemap e páginas públicas. O diagnóstico do código não informa quais páginas já foram indexadas: isso deve ser consultado no Search Console.

Também conferir os geradores de home, concursos e editorial com `--check`, o template de remuneração e os testes desses fluxos. A suíte antiga `test-basic-behaviors.py` contém contratos anteriores à remodelação do site: exige IDs legados e arquivos de dados que já estavam ausentes no commit anterior, e trata links absolutos de raiz como se fossem caminhos fora do projeto. Ela também apontou outras pendências antigas de templates e sintaxe no comparador legado. Essas falhas ficam registradas como limitação da verificação ampla; os testes atuais dos fluxos modificados são executados separadamente.

## Operação no Search Console

Usar a propriedade de domínio `universosegpub.com.br`. Enviar o sitemap preferido `https://universosegpub.com.br/sitemap.xml`, conferir seu processamento e inspecionar as URLs canônicas mais importantes. O cadastro antigo usava o endereço com `www`, que redireciona para o domínio preferido.

O relatório de indexação é atrasado em relação ao site. URLs alternativas com canonical adequada e páginas de redirecionamento podem ser exclusões esperadas. Os dez exemplos marcados como erro de redirecionamento foram verificados em HTTP nesta etapa: cada URL com `www` respondeu 301, seguida de 200 no domínio preferido. Solicitar revalidação dessa categoria, sem declarar antecipadamente que o Google concluiu a validação.

A solicitação foi enviada nesta etapa e a interface confirmou “Validação iniciado — Início: 20/10/2026”. O resultado final permanece em processamento pelo Google.

O sitemap sem `www` foi enviado e a interface confirmou **Processado**, com 31 páginas encontradas e leitura em 20/10/2026. Isso confirma o recebimento das URLs, não a indexação de todas elas. A inspeção individual do artigo da PCMG confirmou que essa URL já está no Google.

## Como avaliar o resultado

Comparar períodos de 28 dias completos no Search Console, por página e consulta: cliques, impressões, CTR e posição média. Priorizar os guias que já recebem impressões, lendo também a intenção das pesquisas. No Analytics, acompanhar sessões vindas de pesquisa orgânica, navegação para outras páginas e cliques em produtos. Solicitação de indexação e envio de sitemap não confirmam, por si só, indexação ou melhoria de posição.

Fontes oficiais consultadas:

- [Fundamentos de SEO](https://developers.google.com/search/docs/fundamentals/seo-starter-guide?hl=pt-br)
- [URLs canônicas](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls?hl=pt-br)
- [Sitemaps e uso correto de lastmod](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap?hl=pt-br)
- [Noindex e acesso pelo rastreador](https://developers.google.com/search/docs/crawling-indexing/block-indexing?hl=pt-br)

# Segunda etapa — 28/12/2026

## O que explica o guia da PMMG

De maio a 18/10/2026 os guias tinham "Salário [sigla] 2026" no título. Em 19/10
todos passaram a "Remuneração [sigla]: cargos, composição...", sem "salário" e
sem o ano. Em 20/10 só PMMG, PCMG e PMERJ voltaram a "Salários [sigla] 2026" e
ganharam links diretos na página de remuneração. A formatação era a mesma em
todos. A explicação mais provável é o título igual ao que se pesquisa, somado
aos links diretos. É uma inferência pelo histórico do código: confirmar no
Search Console, por página e consulta.

## O que mudou

- 38 guias com o mesmo padrão de título, resposta logo no início e tabela
  completa em HTML. PMMG, PCMG e PMERJ mantiveram título, H1 e endereço.
- Página nova com o salário de soldado nas 27 polícias militares.
- Títulos e descrições das demais páginas escritos com as palavras da pesquisa.
- Links diretos para os guias em início, remuneração, concursos e índice.

## Manutenção

- Lista dos guias e ano: `scripts/lib/guias-salariais.mjs` (`ANO` e `GUIAS`).
  Os endereços terminam em 2026 e não devem mudar quando o ano virar: troque só
  o ano dos títulos, e apenas depois de conferir a tabela do novo ano.
- Montagem da página: `scripts/lib/guia-salarial.mjs`.
- Depois de mudar: `node scripts/build-editorial.mjs`,
  `node scripts/build-home.mjs`, `node scripts/build-concursos.mjs`,
  `python3 scripts/build-static-pages.py --sync` e `npm test`.

# Terceira etapa — 28/12/2026: ofertas, concursos e compartilhamento

## O que mudou

- 60 guias de salário e 8 páginas para quem já está se preparando: cinco
  concursos, teste físico, prova e enxoval do curso de formação.
- Ordem dos guias: resposta curta, situação do concurso, uma linha de oferta,
  introdução e tabela. No celular, a oferta fica dentro das duas primeiras telas.
- Aviso de cookies curto, com recusar e aceitar lado a lado e do mesmo tamanho.
  Enquanto ele está aberto, a barra fixa de oferta não aparece.
- Títulos com o período 2026/2027. Os endereços não mudaram.
- Uma imagem própria por página para WhatsApp, redes e Google Discover, com
  `max-image-preview:large` em todas as páginas públicas.
- Aviso automático ao Bing e aos outros buscadores do IndexNow a cada
  publicação. O Google não usa o IndexNow: para ele valem o sitemap e o Search
  Console.

## Onde editar

| O quê | Arquivo |
|---|---|
| Guias de salário (textos e destaques) | `scripts/lib/guias-salariais.mjs` |
| Editais lidos: prova, teste físico, banca | `scripts/lib/editais.mjs` |
| Páginas de concurso, teste físico, prova e enxoval | `scripts/lib/paginas-concurso.mjs` |
| Prazos da página Concursos e da faixa nos guias | `data/concursos/destaques.json` |
| Cinco destaques da página inicial | `data/inicio/concursos.json` |
| Ações judiciais (decisões, assuntos e leis) | `data/acoes-judiciais.json`; veja `ACOES-JUDICIAIS-2026-12-28.md` |

Um prazo que mudou costuma aparecer nos três últimos. Atualize também
`revisadoEm`: depois de 14 dias sem revisão, o site troca "inscrições abertas"
por "atualização a conferir". O roteiro completo está em `REVISAO-CONCURSOS.md`.

Página nova de salário é um item novo em `GUIAS`. As opções estão explicadas no
topo do arquivo. Ficaram de fora as corporações com tabela igual à da PM do
mesmo estado, para não criar páginas repetidas.

## Depois de editar

```sh
node scripts/build-editorial.mjs && node scripts/build-home.mjs && node scripts/build-concursos.mjs
python3 scripts/build-static-pages.py --sync
node scripts/gerar-imagens-compartilhar.mjs   # só para página nova ou título alterado; depois rode o build-editorial de novo
npm test
```

Faça o commit, rode `npm run build:seo` e envie o sitemap em outro commit: a data
de cada página vem do histórico do Git.

## Imagens de compartilhamento

`scripts/gerar-imagens-compartilhar.mjs` grava `img/compartilhar/<página>.jpg`
(1200 × 630). Precisa do Playwright instalado. Sem imagem própria, a página usa
`portal.jpg`. As imagens não trazem valores de salário, porque os aplicativos
guardam a imagem antiga por muito tempo.

## IndexNow

`.github/workflows/avisar-buscadores.yml` roda quando a `main` recebe mudança em
HTML ou no sitemap. Ele espera a versão nova aparecer no ar e envia só as páginas
alteradas que estão no sitemap. O arquivo `.txt` com 32 letras e números na raiz é
a chave pública do serviço: não apague nem renomeie. Para ver a lista sem enviar:
`node scripts/avisar-buscadores.mjs <commit anterior> --ver`.
