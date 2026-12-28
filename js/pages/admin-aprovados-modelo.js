import { ganho } from './admin-produtos-modelo.js?v=20261228painel1';

/* Cursos da Hotmart que a pessoa dona do site aprovou (data/produtos/candidatos.json) e que ainda esperam o link de
   afiliado ou o ganho por venda. Aqui só há leitura de texto e montagem dos dados; a tela está em
   admin-aprovados.js. O ganho vai para a tabela privada do painel: nunca para o repositório, que é público, nem
   para o site. */

/* Aceita o link curto de afiliado ou o endereço do produto com ?ref=. O dp=1 abre a página do produto na
   própria Hotmart: sem ele, alguns cursos levam ao site do produtor, que não diz se a venda está ligada. */
export function linkAfiliado(valor) {
  let url;
  try { url = new URL(String(valor).trim()); } catch { return null; }
  const codigo = url.hostname === 'go.hotmart.com' ? url.pathname.slice(1).replace(/\/+$/, '')
    : /(^|\.)hotmart\.com$/.test(url.hostname) ? url.searchParams.get('ref') : '';
  return url.protocol === 'https:' && /^[A-Z]\d{5,12}[A-Z]$/i.test(codigo || '') ? `https://go.hotmart.com/${codigo.toUpperCase()}?dp=1` : null;
}
/* A página de venda abre o curso, mas não rende comissão: quem só tem ela ainda espera o link. */
export function semLinkDeAfiliado(href) {
  try { const { hostname } = new URL(href); return /(^|\.)hotmart\.com$/.test(hostname) && hostname !== 'go.hotmart.com' && !linkAfiliado(href); } catch { return false; }
}
/* Por que este endereço não deve ir para o site. Vazio quando está tudo certo. */
export function problemaDoLink(href, curso) {
  if (semLinkDeAfiliado(href)) return 'Este endereço abre o curso, mas não rende comissão. Cole o seu link de afiliado, que começa com https://go.hotmart.com/, ou desmarque “Mostrar no site”.';
  if (curso && linkAfiliado(href)?.includes(`/${curso.codigo}?`)) return 'Este é o link do produtor e não rende comissão. Copie o seu em Meus produtos > Sou Afiliado(a).';
  return '';
}

const simples = texto => String(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/* "R$ 1.234,56" vira 1234.56. Zero conta como "não achei": curso aprovado não paga comissão zero. */
function valor(texto) {
  const limpo = String(texto || '').replace(/[^\d.,]/g, ''), centavos = /[.,](\d{1,2})$/.exec(limpo);
  const numero = Number(centavos ? `${limpo.slice(0, centavos.index).replace(/[.,]/g, '')}.${centavos[1]}` : limpo.replace(/[.,]/g, ''));
  return numero > 0 ? numero : null;
}
/* A situação do pedido fica na primeira linha das anotações privadas. A ordem importa: "não aprovado" vem antes de "aprovado". */
const SITUACOES = {
  recusa: { padrao: /nao aceita|sem afilia|fechad|recusad|negad|reprovad|nao (foi )?aprovad/, etiqueta: ['Não aceita afiliados', 'atencao'], nota: 'Não aceita afiliados' },
  aprovado: { padrao: /aprovad|liberad/, etiqueta: ['Aprovado, falta o link', 'bom'], nota: 'Afiliação aprovada, falta o link' },
  pedido: { padrao: /pedid|solicit|aguard|analise|pendente/, etiqueta: ['Pedido enviado', ''], nota: 'Pedido de afiliação enviado' },
  sumido: { padrao: /nao (achei|encontr|aparec)/, etiqueta: ['Não encontrado', 'atencao'], nota: 'Não encontrado no mercado de afiliação' }
};
const situacaoDaLinha = linha => Object.values(SITUACOES).find(s => linha.startsWith(s.nota));
export const etiquetaDeEspera = notas => String(notas || '').split('\n').map(situacaoDaLinha).find(Boolean)?.etiqueta || null;
const semSituacao = notas => String(notas || '').split('\n').filter(l => !situacaoDaLinha(l)).join('\n').trim();

/* Lê a lista que o Claude do Chrome monta, uma linha por curso:
     número ; situação ; link ; ganho R$ 0,00 ; preço R$ 0,00 ; comissão 0%
   Aceita também tabela com "|" e linha escrita à mão, só com o que a pessoa souber. */
export function lerLista(texto, cursos) {
  const conhecidos = new Map(cursos.flatMap(c => [[String(c.numero), c], [c.codigo, c]])), lidos = new Map(), avisos = [];
  for (const linha of String(texto || '').slice(0, 50000).split(/\r?\n/).map(l => l.trim()).filter(Boolean)) {
    const enderecos = linha.match(/https?:\/\/[^\s;|<>()[\]"']+/g) || [], resto = enderecos.reduce((t, endereco) => t.replace(endereco, ' '), linha);
    const curso = (resto.match(/[A-Z]?\d{5,12}[A-Z]?/g) || []).map(t => conhecidos.get(t)).find(Boolean);
    if (!curso) { if (enderecos.length || /\d{5}/.test(resto)) avisos.push(`Não reconheci o curso desta linha: ${linha.slice(0, 90)}`); continue; }
    const lido = { link: enderecos.map(linkAfiliado).find(Boolean) || null, ganho: null, preco: null, percentual: null, situacao: '' }, soltos = [];
    for (const coluna of resto.split(/[;|\t]/).map(simples)) {
      const porcento = /([\d.,]*\d)\s*%/.exec(coluna)?.[1], semPorcento = coluna.replace(/[\d.,]*\d\s*%/, ' '), nome = /ganho|preco|comissao/.exec(coluna)?.[0];
      const reais = valor((/r\$\s*([\d.,]*\d)/.exec(semPorcento) || (nome && /(\d[\d.,]*)/.exec(semPorcento)))?.[1]);
      if (porcento) lido.percentual ??= valor(porcento);
      if (reais && nome === 'preco') lido.preco ??= reais;
      else if (reais && nome) lido.ganho ??= reais;
      else if (reais) soltos.push(reais);
      if (!nome) lido.situacao ||= Object.keys(SITUACOES).find(s => SITUACOES[s].padrao.test(coluna)) || '';
    }
    lido.ganho ??= soltos.shift() ?? null; lido.preco ??= soltos.shift() ?? null;
    if (lido.percentual > 100) lido.percentual = null;
    if (lido.link && problemaDoLink(lido.link, curso)) { avisos.push(`${curso.titulo}: ${problemaDoLink(lido.link, curso)}`); lido.link = null; }
    if (lido.ganho && lido.preco && lido.ganho > lido.preco) avisos.push(`${curso.titulo}: o ganho está maior que o preço. Confira antes de salvar.`);
    const antes = lidos.get(curso.codigo) || {};
    lidos.set(curso.codigo, Object.fromEntries(Object.entries(lido).map(([campo, novo]) => [campo, novo || antes[campo] || novo])));
  }
  // O mesmo link em dois cursos quer dizer que algum foi trocado: nenhum dos dois entra até conferir.
  const porLink = new Map();
  for (const [codigo, { link }] of lidos) if (link) porLink.set(link, [...(porLink.get(link) || []), codigo]);
  for (const codigos of porLink.values()) if (codigos.length > 1) {
    avisos.push(`O mesmo link veio em ${codigos.map(c => cursos.find(x => x.codigo === c).titulo).join(' e em ')}. Confira qual é o certo.`);
    for (const codigo of codigos) lidos.get(codigo).link = null;
  }
  return { lidos, avisos };
}

export const fonteDoCurso = curso => `Hotmart, produto ${curso.numero}`;
/* O que o painel grava. Com o link novo, o curso entra no site; sem link, fica guardado e pausado. Quem já está
   no site só recebe o ganho. Devolve null quando a lista não trouxe nada de novo para o curso. */
export function montarRegistro({ curso, produto: p, comissao }, lido, hoje) {
  const antes = comissao || {}, dia = hoje.split('-').reverse().join('/'), notas = semSituacao(antes.observacoes), esperaLink = semLinkDeAfiliado(p.href);
  const valores = Boolean(lido.ganho || lido.preco || lido.percentual), link = esperaLink ? lido.link : null;
  if (!valores && !link && !(esperaLink && lido.situacao)) return null;
  return {
    entraNoSite: Boolean(link),
    produto: { titulo: p.titulo, descricao: p.descricao || '', href: link || p.href, imagem: p.imagem.src, ativo: esperaLink ? Boolean(link) : p.ativo !== false, destaque: Boolean(p.destaque) },
    comissao: { preco: lido.preco ?? antes.preco ?? null, comissao: lido.ganho ?? antes.comissao ?? null, percentual: lido.percentual ?? antes.percentual ?? null, tipo: antes.tipo || 'maxima',
      conferido_em: valores ? hoje : antes.conferido_em || null, fonte: fonteDoCurso(curso),
      observacoes: link || !esperaLink ? notas : lido.situacao ? [`${SITUACOES[lido.situacao].nota} (visto em ${dia}).`, notas].filter(Boolean).join('\n') : antes.observacoes || '' }
  };
}

/* Um curso aprovado pode estar no catálogo pelo nome, pelo número anotado na fonte ou pelo código que a conferência diária achou. */
const mesmoCurso = (curso, item, referenciaDe) => item.produto.titulo === curso.titulo || item.produto.href === curso.pagina || referenciaDe(item.produto.href) === curso.codigo
  || new RegExp(`\\bproduto ${curso.numero}\\b`).test(item.comissao?.fonte || '');
/* Junta os aprovados com o catálogo do painel. `pendentes` são os que ainda não têm link ou ganho anotado, com
   `semLink` nos que não estão no site. `catalogo` são os produtos com link; o curso que entrou por fora do painel
   leva junto o ganho anotado enquanto esperava. */
export function separar(cursos, itens, comissoes, referenciaDe = () => null) {
  const pendentes = [], catalogo = itens.filter(i => !semLinkDeAfiliado(i.produto.href)).map(i => ({ ...i })), guardados = new Set(itens.filter(i => semLinkDeAfiliado(i.produto.href)));
  for (const curso of cursos) {
    const salvo = [...guardados].find(i => mesmoCurso(curso, i, referenciaDe)), comissao = salvo?.comissao || comissoes.find(c => c.href === curso.pagina);
    guardados.delete(salvo);
    const comLink = catalogo.filter(i => mesmoCurso(curso, i, referenciaDe));
    for (const item of comLink) item.comissao ||= comissao;
    if (!comLink.length) pendentes.push({ curso, comissao, semLink: true, categoria: salvo?.categoria || curso.categoria,
      produto: salvo?.produto || { titulo: curso.titulo, descricao: curso.descricao, href: curso.pagina, imagem: { src: curso.foto }, ativo: false, destaque: Boolean(curso.destaque), novo: true } });
    else pendentes.push(...comLink.filter(i => ganho(i.comissao) == null).map(i => ({ ...i, curso })));
  }
  // Cadastro só com a página de venda, fora da lista de aprovados: também espera o link.
  return { pendentes: [...pendentes, ...[...guardados].map(i => ({ ...i, semLink: true }))], catalogo };
}

/* Texto que a pessoa cola no Claude do Chrome, já com a conta da Hotmart aberta por ela. */
export function instrucao(cursos) {
  return `Peça afiliação na Hotmart aos cursos da lista que está no fim deste texto. Já entrei na minha conta neste Chrome e já aprovei cada um destes cursos.

Para cada curso, na ordem da lista:
1. Abra https://app.hotmart.com/market (no menu, é Produtos > Afiliar-se a um produto) e busque pelo nome.
2. Confira o nome, o produtor e, se aparecer, o número do produto. Há cursos parecidos: na dúvida, não peça e me pergunte.
3. Anote quanto a página diz que eu ganho por venda, o preço e a porcentagem de comissão.
4. Clique em "Afilie-se agora" ou em "Solicitar afiliação". Se eu já for afiliado ou já tiver pedido, não peça de novo.

Depois abra Produtos > Meus produtos > Sou Afiliado(a). Em cada curso liberado, clique no ícone de link ao lado de "Promover produto" e copie o meu link, na aba "Links para Afiliados". Ele começa com https://go.hotmart.com/.

Regras:
- Só os cursos da lista. Se um não aparecer ou não aceitar afiliados, anote e siga para o próximo. Não troque por outro.
- Não compre nada e não mude dados da conta, do banco ou da senha.
- Se aparecer um termo para aceitar, uma pergunta do produtor ou um pedido de senha, pare e me mostre.
- Não invente nada. O que não encontrar, escreva "não achei".

No fim, me entregue uma linha por curso, neste formato:
número ; situação ; link ; ganho R$ 0,00 ; preço R$ 0,00 ; comissão 0%
Em situação, escreva aprovado, pedido enviado, não aceita afiliados ou não achei.

Depois abra https://universosegpub.com.br/admin-produtos.html, cole essas linhas no campo "Lista da Hotmart" e clique em "Conferir lista". Se a página pedir login, espere eu entrar. Pare aí: quem confere e salva sou eu.

Cursos (número ; nome ; produtor ; página para comparar):
${cursos.map(c => `${c.numero} ; ${c.nome} ; ${c.produtor} ; ${c.pagina}`).join('\n')}`;
}
