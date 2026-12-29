# Produtos e comissões no admin

Página: `/admin-produtos.html`, aba “Produtos” do painel. Usa o mesmo login e a
mesma sessão do administrador. Visão geral do painel: `docs/PAINEL-ADMIN.md`.

## Operação

- Lista todas as cinco categorias do catálogo Supabase, inclusive anúncios
  pausados e links bloqueados, com os cliques dos últimos 30 dias e o ganho por
  venda. Filtros por categoria, situação, nome ou link, e também “Sem clique em
  30 dias” e “Sem comissão anotada”. Ordem por cliques, ganho ou nome.
- Permite cadastrar, editar e pausar anúncios sem apagar o cadastro. Edita
  nome, descrição, imagem, Hotlink e prioridade. Categorias e filtros
  institucionais existentes são preservados. Anúncio novo vai para a página da
  sigla escrita no nome; sem sigla, serve para todas.
- Mostra também os produtos que a revisão pôs no site sem passar pelo painel
  (`docs/REVISAO-PRODUTOS.md`), com a marca “incluído pela revisão”. Ao salvar um
  deles aqui, passa a valer o que está no painel, inclusive a pausa.
- O filtro “Repetidos” mostra o que está ativo no painel, mas não aparece na loja
  porque outro cadastro já mostra o mesmo produto (`docs/REVISAO-PRODUTOS.md`). Ao
  salvar um produto que já está no site, o painel avisa e não grava.
- Comissão, preço de referência, percentual, natureza do valor, fonte, data
  de conferência e observações ficam em `produtos_comissoes`, com RLS restrita
  aos usuários de `hotmart_admins`. Não são incorporados ao catálogo público.
- Ganho informado em reais tem prioridade. Sem ele, preço × percentual
  aparece como estimativa. Campos vazios significam “não informado”, e zero
  significa R$ 0. “Simular ganho por mês” usa só produtos no site com ganho
  conhecido e é independente das vendas recebidas no painel Hotmart.
- Apenas Hiper-Estudo começa com valores conferidos: preço de referência
  R$ 298, comissão anunciada de até R$ 134 e percentual de 50%, em 18/10/2026.
  O percentual não substitui o teto informado e não garante ganho mínimo.
  Outros produtos aguardam conferência; não foram inventadas comissões.

## Cursos novos que você aprovou

Primeira parte da aba Produtos. Reúne os cursos de `data/produtos/candidatos.json`
que têm `aprovado` (a data em que a pessoa dona do site disse sim) e ainda não têm o link
de afiliado ou o ganho por venda. Com os dois, o curso sai dali e segue na lista
comum. Esses cursos não contam em “Produtos no site” enquanto não têm link.

1. “Copiar instrução” leva um texto pronto para o Claude no Chrome, que pede a
   afiliação na conta da Hotmart já aberta e devolve uma lista.
2. A lista colada em “Lista da Hotmart” é lida por
   `js/pages/admin-aprovados-modelo.js`. “Conferir lista” mostra os valores em cada
   curso sem gravar nada; “Salvar” grava um por um, com a função do painel.
3. Com link, o curso entra no site. Sem link, fica guardado como pausado, com a
   página de venda no lugar do link e a situação do pedido nas anotações.

Curso sem afiliação aberta (o produtor não aceita ou ele não está no mercado da
Hotmart) fica recolhido embaixo da lista e não conta como pendência.

O link do próprio produtor e a página de venda não rendem comissão: o painel recusa
os dois quando “Mostrar no site” está marcado. O ganho por venda vai só para
`produtos_comissoes`. Nunca escreva esse valor em `candidatos.json` nem em outro
arquivo do repositório, que é público.

O texto do anúncio e o prazo da prova vêm de `candidatos.json`. A rotina diária
(`docs/REVISAO-PRODUTOS.md`) os liga ao link salvo aqui e avisa, no resumo da
execução, quando o link abre um curso diferente do nome.

## Publicidade no portal

Nos guias de salário e de concurso, a indicação principal aparece em uma linha antes
da tabela, no cartão com os detalhes e, no celular, em uma barra no rodapé que a
pessoa pode fechar e que some quando há oferta na tela. A linha do meio do texto e
os outros cartões mostram, cada um, um produto diferente. Nas outras páginas há até
três faixas, também sem repetir. A ordem vem de
`js/services/produtos-relevancia.js`: primeiro o curso da instituição que o
visitante está lendo, depois um de estudo e um de treino para o TAF. Curso de
outro estado não aparece. Produto destacado no painel ganha prioridade entre os
gerais. Rótulo de publicidade, aviso de afiliado, imagens e links patrocinados.
Não há popup.

**Para um produto novo aparecer na página certa, escreva a sigla no nome dele**
(ex.: "Curso PMMG para Soldado"). Ele entra sozinho no guia, na loja filtrada e no
botão da instituição.

O link pode ser de qualquer loja com HTTPS. Hotmart, Shopee, Estratégia Concursos,
Nova Concursos e Amazon aparecem pelo nome; as demais, como "loja parceira"
(lista `LOJAS`, no mesmo arquivo). Os cliques de todas entram no Analytics, sem o
código de afiliado, desde que o produto esteja cadastrado no painel.

O comparador de carreiras recebe uma faixa só, no elemento marcado com
`data-lugar-oferta`, abaixo do resultado.

Os cursos conferidos têm uma ficha em `FICHAS`, no mesmo arquivo: por que serve,
o que vem no curso e o que conferir antes de comprar. A ficha é ligada ao código
do link. No cartão desses cursos, ela aparece no lugar da descrição e das
etiquetas do painel; nos demais produtos, vale o que está no painel. Se o link
mudar, a ficha deixa de aparecer e volta o texto do painel. Só entra na ficha o
que a página de venda informa, e a nota da Hotmart só é mostrada com cinco
avaliações ou mais. `baixa` tira da indicação principal o curso mal avaliado.

O site troca o nome só dos anúncios listados em `NOMES`: os antigos, com título
comprido, e os cursos do mesmo produtor com capas quase iguais. Se o título for
alterado no painel, vale o que foi escrito no painel.

Endereços como `produtos.html?inst=pmerj` abrem a loja já filtrada.
Nos guias, o SRC da Hotmart usa a sigla: `usp|pmerj|art1|produto`.
Hotlinks preservam o código do afiliado e recebem SRC por página/posição.

Anúncios com `ativo: false` não aparecem na vitrine, nos espaços novos ou
nas laterais legadas. Links que pararam de vender ficam bloqueados, e uma rotina
diária tira e devolve os da Hotmart (`docs/REVISAO-PRODUTOS.md`). Alterações chegam quando o visitante abre/recarrega uma página:
o cache acelera a primeira renderização e é revalidado no servidor em seguida.
O JSON local de livros é apenas fallback quando a categoria não existe no banco.

## Banco e validação

Migração `20261018184933_admin_produtos.sql`, aplicada no projeto
`luggjibketdxztvsgzgo` pelo SQL Editor autenticado. Não executar `db push`
sem reconciliar o histórico das migrações anteriormente aplicadas pelo painel.

`admin_salvar_produto` verifica o usuário no servidor, valida categoria,
link HTTPS, imagem e campos; salva anúncio e comissão em uma transação.
Bloqueio de linha e versão do catálogo impedem sobrescrever uma edição recente
feita em outra aba. A comissão do link anterior permanece registrada ao trocar
o link; não há exclusão irreversível no gerenciador.

Verificações: `node --test scripts/test-admin-produtos.mjs
scripts/test-admin-aprovados.mjs scripts/test-campanhas-hotmart.mjs
scripts/test-produtos-disponibilidade.mjs`.
`scripts/test-admin-produtos.sql` testa salvamento, pausa, conflito de versão,
RLS e bloqueio de anônimo em transação revertida no projeto indicado.
Interface testada em Chrome local com catálogo real e gravações simuladas;
12 páginas públicas verificadas em desktop/celular, com três anúncios e SRC.

Referência de funções e permissões:
https://supabase.com/docs/guides/database/functions

## Simulação mensal

Cada produto tem uma quantidade independente de vendas/mês, iniciada em zero.
O total mensal soma todas as linhas simuladas, inclusive as escondidas pelos
filtros. Vendas sem comissão conhecida são contadas e explicitamente excluídas
do total financeiro. Quantidades inválidas não entram na soma. Há aplicação
em lote aos resultados filtrados e botão para zerar. As quantidades ficam na
sessão do navegador; não criam vendas reais nem alteram dados da Hotmart.

## Conferência comercial de 18/10/2026

Os 71 cadastros foram conferidos. Gravados no banco privado: 53 preços e
comissões em reais (20 Hotmart e 33 Shopee), além dos percentuais disponíveis.
Dezessete anúncios não têm oferta vigente: dez cursos Hotmart suspensos e
sete itens Shopee anteriormente retirados. Uma bota Acero Colt permanece sem
preço/comissão no painel específico da Shopee, que retorna campos vazios;
o link foi preservado por não haver confirmação suficiente de remoção.

Na Hotmart, os preços e ganhos são máximos anunciados no Mercado de Afiliação;
foram evitados cálculos brutos de preço × percentual que superestimariam o
ganho. Na Shopee, usados os valores estimados da linha Redes sociais, incluindo
comissão da loja quando exibida e preservando o arredondamento da plataforma.
Nenhum valor de Lives/Vídeo foi aplicado ao site. Fonte, data e observações
ficam em cada registro privado. Campos já preenchidos no admin foram preservados.
Os valores financeiros completos e o SQL de importação não foram publicados no
repositório. Atualização verificada por consulta no banco e leitura do admin.

As estatísticas de comissão referem-se aos anúncios publicados: 54 publicados,
53 com ganho conhecido e um sem comissão vigente. A tabela mantém os 71
cadastros, incluindo os fora da exibição.
