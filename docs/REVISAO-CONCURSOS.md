# Revisão dos concursos

Roteiro da revisão feita a cada duas semanas por uma tarefa programada. Vale
também para quem revisar à mão.

O site só mostra "inscrições abertas" com uma revisão de até 14 dias. Depois
disso, troca o aviso por "atualização a conferir".

## 1. Ver se é hora

```sh
git switch main && git pull --ff-only
node scripts/conferir-concursos.mjs
```

- `EM DIA`: pare aqui, sem mudar nada. O agendador não repete de duas em duas
  semanas, então a tarefa abre toda semana. A semana do meio serve para tentar de
  novo quando a revisão anterior falhou.
- `HORA DE REVISAR`: a ferramenta lista os prazos, os arquivos que o Cebraspe
  publicou desde a última revisão e as fontes que não abriram.

## 2. Conferir cada concurso

A resposta vem do edital, da banca, da corporação ou do governo.

| Onde | Como ler |
|---|---|
| Cebraspe | A ferramenta já consulta o prazo e os arquivos novos. Abra os PDFs que mudam prazo, vagas, prova ou etapa |
| FGV, PMPR, Bombeiros de MG, Agência Minas | As páginas abrem normalmente |
| Instituto AOCP | A página do concurso recusa leitura automática (403). Use `noticias.institutoaocp.org.br`, da própria banca |
| Fundação Cesgranrio e portal de concursos da SEPM-RJ | Recusam leitura automática (403). Use a busca na internet restrita a esses domínios |
| Sites da PMMG e da Polícia Civil de MG | Não responderam em 28/12/2026. Use a Agência Minas e a busca |
| Jornais e blogs | Servem para descobrir a notícia. No texto, só com a origem citada: "segundo o governador em 22/05/2026" |

- Não contorne bloqueio de site e não preencha com suposição. Sem confirmação
  oficial, deixe o item como está, com o `revisadoEm` dele na data antiga, e conte
  no relatório.
- Procure também o edital dos que ainda não têm: soldado da PMMG, da PMERJ e da
  PMPR, e a PCMG.
- Concurso novo da segurança pública entra na lista quando o edital ou a página da
  banca foi lido nesta revisão. Sem isso, ele só aparece no relatório. Página nova
  em `artigos/` também fica como sugestão no relatório.

## 3. Corrigir

| O quê | Arquivo |
|---|---|
| Lista completa: situação, prazo, etapa, resumo e faixa dos guias | `data/concursos/destaques.json` |
| Cinco destaques da página inicial, iguais aos da lista | `data/inicio/concursos.json` |
| Textos das páginas de concurso | `scripts/lib/paginas-concurso.mjs` |
| Edital novo: prova e teste físico | `scripts/lib/editais.mjs` |

- `situacao` pode ser `inscricoes` (com `inicio` e `fim`), `andamento`,
  `preparacao` ou `anuncio`. Inscrição terminada vira `andamento`, com `titulo`,
  `prazo`, `resumo`, `etapa`, `faixa` e `acao` reescritos. O item `pcpe-2026` é o
  modelo.
- A lista vai dos abertos, com o prazo mais próximo na frente, para os previstos e
  depois os em andamento. Concurso homologado sai, menos o que tem página própria.
- Escreva datas completas (04/01/2027) e frases que continuem certas se o prazo
  vencer antes da próxima revisão. Data futura de prova é "prevista".
- `revisadoEm` do arquivo recebe a data da revisão. O de cada item só muda se ele
  foi conferido. `CONFERIDO`, em `editais.mjs`, só muda depois de conferir os
  cinco concursos com página: ele aparece nas oito páginas de preparação.
- Não mude `ATUALIZADO` nem `VERSAO` em `build-editorial.mjs`: são a data dos
  guias de salário e a versão de CSS e JS.
- O repositório é público: nada de nome de candidato, dado pessoal ou número do
  Analytics.

Para copiar os cinco destaques da página inicial, com os `id` na ordem desejada:

```sh
node -e "
const fs = require('fs'), ler = a => JSON.parse(fs.readFileSync(a, 'utf8'));
const lista = ler('data/concursos/destaques.json'), home = ler('data/inicio/concursos.json');
home.itens = process.argv.slice(1).map(id => lista.itens.find(i => i.id === id));
home.revisadoEm = lista.revisadoEm;
fs.writeFileSync('data/inicio/concursos.json', JSON.stringify(home, null, 2) + '\n');
" id-1 id-2 id-3 id-4 id-5
```

## 4. Gerar, testar e publicar

```sh
git switch -c claude/revisao-concursos-AAAA-MM-DD
node scripts/build-editorial.mjs && node scripts/build-home.mjs && node scripts/build-concursos.mjs
python3 scripts/build-static-pages.py --sync
npm test
git add -A && git commit -m "content: revisão dos concursos de DD/MM/AAAA"
npm run build:seo && npm run test:seo
git add -A && git commit -m "chore: atualiza as datas do sitemap"
git push -u origin HEAD
gh run list -R erwinklein94/UniSegPub-Alpha --branch "$(git branch --show-current)" --limit 1
```

- O `build:seo` pede o histórico completo. Se ele reclamar, rode
  `git fetch --unshallow`.
- Mudou o título de uma página? Rode `node scripts/gerar-imagens-compartilhar.mjs`
  e depois o `build-editorial` outra vez.
- Teste que falha aponta erro no conteúdo: corrija o conteúdo, não o teste.
- Com "Testes" em `success`, publique com `git push origin HEAD:main`. Não abra
  pull request e não use push forçado. Se a `main` andou, traga as mudanças com
  `git pull --rebase origin main` e teste de novo.

## 5. Conferir no ar

A publicação leva cerca de dois minutos. Confira se o arquivo no ar é igual ao
daqui e abra as páginas alteradas:

```sh
for f in index.html concursos.html data/concursos/destaques.json; do
  curl -s "https://universosegpub.com.br/$f?$(date +%s)" | cmp - "$f" && echo "$f no ar"
done
```

## 6. Produtos

Na mesma visita, faça a parte "A cada duas semanas" de `docs/REVISAO-PRODUTOS.md`.

## 7. Relatório

Em português simples e curto: o que mudou no site, o que não deu para confirmar em
fonte oficial, concursos novos que valem uma página e o que depende da pessoa dona
do site. Se algo impediu a publicação, a `main` fica como estava e o relatório diz
o motivo.
