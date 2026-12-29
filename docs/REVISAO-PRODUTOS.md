# Revisão dos produtos

O que é automático, como pôr um produto no site sem passar pelo painel e o que
conferir duas vezes por mês. A revisão dos concursos é outra tarefa, com roteiro
próprio (`REVISAO-CONCURSOS.md`).

## O que roda sozinho

`.github/workflows/conferir-produtos.yml` abre todo dia, às 6h23 de Brasília, a
página de cada curso da Hotmart:

- parou de vender ou a página sumiu: o curso sai do site no mesmo dia. Antes de
  tirar, a rotina pergunta de novo;
- voltou a vender: volta ao site. Se estiver pausado no painel, continua pausado;
- nota nova na Hotmart: o cartão passa a mostrar (só com cinco avaliações ou mais);
- link novo salvo no painel, de um curso que tem texto em `candidatos.json`: o curso
  ganha esse texto e o prazo da prova. Se o link abre outro curso, a rotina só avisa,
  com “CONFIRA NO PAINEL”;
- o mesmo curso cadastrado com dois links: a rotina avisa, com “CONFIRA NO PAINEL”,
  e o registro da execução lista as instituições com mais de um curso no site;
- resposta duvidosa: nada muda.

Se mais de cinco cursos caírem no mesmo dia, ou se metade não responder, a rotina
não mexe em nada e termina com erro, porque o mais provável é um defeito da
consulta. Confira alguns à mão. Se for verdade, rode
`node scripts/conferir-produtos.mjs --gravar --forcar` e publique.

Os dados ficam em `js/services/produtos-disponibilidade.js`, entre as marcas
`<dados>`: `fora` (parados), `notas` e `incluidos`. Só os programas escrevem ali.

Na nuvem do Claude, use `export NODE_USE_ENV_PROXY=1` antes dos comandos abaixo.

## Pôr um curso da Hotmart no site

São duas condições: a pessoa dona do site aprovar aquele curso, pelo nome, antes de
qualquer pedido de afiliação, e existir o link de afiliado dela. Sem o link, a venda
não rende comissão, então o curso não entra.

Curso aprovado recebe em `candidatos.json` os campos `aprovado` (data do sim),
`numero` (número do produto na Hotmart) e `foto`, já guardada em `img/HOTMART/`. Ele
passa a aparecer no painel, em “Cursos novos que você aprovou”
(`ADMIN-PRODUTOS.md`), onde a pessoa dona do site pode colar todos os links de uma vez. Se
os links chegarem por aqui:

1. O texto do anúncio precisa estar em `data/produtos/candidatos.json`, na chave
   do código do produto (o fim do endereço da página de venda). Escreva só o que a
   página de venda informa, inclusive o que falta. A sigla no `titulo` decide em
   qual página o curso aparece. Curso feito para uma prova recebe `ate`, a data
   dela: depois disso ele sai sozinho.
2. `node scripts/incluir-produtos.mjs LINK [LINK...]`. O programa descobre qual
   curso é cada link, confere se está à venda, baixa a foto e diz em quais páginas
   o curso vai aparecer. Ele recusa o link do próprio produtor, que não renderia
   comissão.
3. `npm test` e publicação, como em `REVISAO-CONCURSOS.md`.

Para tirar: `node scripts/incluir-produtos.mjs --retirar CODIGO`.

O painel vence. Se o mesmo link for salvo em Produtos, vale o que está lá,
inclusive a pausa. No painel, esses itens aparecem como "incluído pela revisão".

## Produto repetido

A pessoa dona do site não quer curso nem produto repetido na loja. O site mostra um
só quando dois cadastros têm o mesmo link, o mesmo nome ou a mesma foto da loja:
fica o primeiro. A regra está em `prepararVitrine`, em
`js/services/produtos-disponibilidade.js`. No painel, o que ficou de fora aparece
como “Repetido”, com o nome do que a loja mostra no lugar.

Curso novo para a mesma prova e o mesmo cargo de outro que já está no site entra no
lugar dele. Escreva em `candidatos.json` o campo `noLugarDe`, com o código do link do
antigo, e rode `incluir-produtos.mjs` com o link do novo. Se o novo parar de vender,
for pausado ou a prova passar, o antigo volta sozinho. Copie também o `tambem` da
ficha antiga, que mostra o curso nas páginas vizinhas do mesmo estado.

Siglas parecidas são cursos diferentes: PMMG é a Polícia Militar, e PPMG, a Polícia
Penal de Minas. Quando a capa for quase igual, ponha em `NOMES`
(`js/services/produtos-relevancia.js`) um nome que comece pela corporação.

## Duas vezes por mês

1. `node scripts/conferir-produtos.mjs` mostra a situação de todos e as instituições
   com mais de um curso. Se dois servirem à mesma prova e ao mesmo cargo, fica o
   melhor, com `noLugarDe`.
2. `gh run list -R erwinklein94/UniSegPub-Alpha --workflow conferir-produtos.yml -L 14`
   mostra se a rotina diária está rodando. Falhou? `gh run view ID --log-failed`.
3. Para cada página de concurso e para os editais que saíram desde a última vez,
   procure algo melhor do que o que está no ar:

   ```sh
   node scripts/procurar-cursos.mjs pmmg pm-mg -- pcmg simulado
   ```

   As palavras antes de `--` são procuradas no endereço do produto; as de depois
   são evitadas. A ordem leva em conta nota, número de avaliações e alunos.
4. Abra a página de venda do que parecer melhor e compare os módulos com as
   matérias do edital. Atualize `candidatos.json`, inclusive `conferido_em`.
5. Confira se o que as fichas dizem continua na página de venda: aulas, prazo de
   acesso, promessa de atualização. As fichas dos cursos do painel ficam em
   `js/services/produtos-relevancia.js`.
6. No relatório, pergunte sobre cada curso que valer a troca, com o nome exato e o
   motivo em uma linha. Só depois do sim ele recebe `aprovado`.

### O que não entra

- Curso com nota abaixo de 4 ou que promete aprovação sem mostrar o conteúdo.
- Curso que ensina a responder testes psicológicos usados na seleção.
- Produto sem relação com concurso, treino ou serviço policial.
- Curso que a pessoa dona do site cancelou: Polícia Civil 3.0, do QG Concursos
  (Hotmart nº 2173782, em 28/12/2026).
- Número de comissão, venda ou acesso: o repositório é público.

## Shopee

Depende da API oficial de afiliados. Com o AppID e a senha guardados no GitHub
(Settings → Secrets and variables → Actions) como `SHOPEE_APP_ID` e
`SHOPEE_APP_SECRET`, a mesma rotina diária confere os itens do site. Sem os dois,
ela só avisa.

Os pedidos ficam em `data/produtos/shopee.json`:

- `procurar`: buscas a fazer. O resultado, sem comissão, sai no registro da
  execução: `gh run view ID --log`.
- `incluir`: itens escolhidos, com `produto`
  (`https://shopee.com.br/product/LOJA/ITEM`), `titulo`, `descricao`, `categoria`
  e `ficha`. A rotina gera o link de afiliado, baixa a foto e publica.

Mudar esse arquivo na `main` já dispara a rotina. Item que não aparece na API só é
avisado: ele pode apenas ter saído do programa de afiliados. Para tirar do site,
acrescente o link em `fora`.
