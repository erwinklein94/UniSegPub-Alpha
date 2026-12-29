/* Blocos de HTML usados nos guias de salário e nas páginas de concurso. */
import { EDITAIS, treinoDoEdital } from './editais.mjs';
import { situacaoInicio } from '../../js/pages/inicio-modelo.js';
export const e = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
export const data = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v.split('-').reverse().join('/') : 'não informada';
export const externo = 'target="_blank" rel="noopener noreferrer"';
export const maiuscula = t => t.charAt(0).toUpperCase() + t.slice(1);
export const ARQUIVO_TAF = 'taf-policia-tabela-de-indices.html', ARQUIVO_PROVAS = 'prova-concurso-policial-quantas-questoes.html', ARQUIVO_ENXOVAL = 'enxoval-curso-de-formacao-policia-militar.html';
const AVISO = '<p class="ofertas-aviso">Publicidade · links de afiliado</p>';
const COMO = 'Como escolhemos: cargo, conteúdo e condições da página de venda. Não fizemos os cursos nem testamos os produtos. Podemos receber comissão pela compra, sem custo a mais para você. O pagamento é feito na loja, e compras pela internet têm 7 dias para arrependimento (art. 49 do Código de Defesa do Consumidor).';
const rodape = inst => `<p class="ofertas-rodape"><a class="ofertas-todas" href="/produtos.html${inst ? '?inst=' + e(inst) : ''}">Ver todos os cursos e materiais →</a><small>${COMO}</small></p>`;
/* Ofertas para quem vai prestar concurso. Com `tema`, a vitrine é de um tipo de item (taf, calcado, enxoval). */
export function secaoOfertas({ inst = '', uf = '', sigla = '', titulo, texto, tema = '', limite = 0 }) {
  const { treino, texto: indice } = treinoDoEdital(inst);
  const extras = [['tema', tema], ['limite', limite]].map(([k, v]) => v ? ` data-${k}="${e(v)}"` : '').join('');
  return `<section class="inst-card inst-wide ofertas" id="materiais" data-ofertas data-inst="${e(inst)}" data-uf="${e(uf)}" data-sigla="${e(sigla)}" data-treino="${treino}" data-treino-texto="${e(indice)}"${extras} aria-labelledby="materiais-titulo">${AVISO}<h2 id="materiais-titulo">${e(titulo)}</h2><p>${e(texto)}</p><div class="ofertas-grade" data-ofertas-grade></div>${rodape(inst)}</section>`;
}
/* Itens para quem já trabalha na área. Começa escondida: só aparece se o catálogo tiver o que mostrar. */
export const secaoServico = ({ tema, titulo, texto }) => `<section class="inst-card inst-wide ofertas ofertas--servico" data-ofertas-servico="${e(tema)}" aria-labelledby="servico-titulo" hidden>${AVISO}<h2 id="servico-titulo">${e(titulo)}</h2><p>${e(texto)}</p><div class="ofertas-grade" data-ofertas-grade></div></section>`;
/* O JavaScript preenche: a chamada do topo traz a indicação principal, e as outras, um produto que não está em mais
   nenhum ponto da página. Sem catálogo, o parágrafo some. */
export const linhaOferta = '<p class="oferta-linha" data-oferta-linha></p>';
/* A mesma linha aparece antes da tabela. No celular, a barra fixa só entra depois que a pessoa responde ao aviso de cookies. */
export const linhaOfertaTopo = '<p class="oferta-linha oferta-linha--topo" data-oferta-linha></p>';
/* Botão que abre o WhatsApp com o título e o endereço da página, marcado para o Analytics reconhecer a visita. */
export function botaoCompartilhar({ arquivo, titulo, rotulo = 'Enviar no WhatsApp' }) {
  const link = `https://universosegpub.com.br/artigos/${arquivo}?utm_source=whatsapp&utm_medium=compartilhar`;
  return `<a class="compartilhar" data-compartilhar href="https://wa.me/?text=${e(encodeURIComponent(`${titulo}\n${link}`))}" ${externo}>${e(rotulo)}</a>`;
}
/* Situação do concurso, com as datas por extenso para o texto não ficar errado quando o prazo passar. */
export function faixaConcurso(concurso, de, revisadoEm) {
  if (!concurso?.faixa) return '';
  const destino = concurso.pagina ? [concurso.pagina, 'Ver o guia do concurso →'] : [`/concursos.html#concurso-${concurso.id}`, 'Ver prazos e fonte →'];
  // Verde só quando a inscrição está aberta no dia da conferência; um prazo que ainda vai começar não conta.
  const revisao = concurso.revisadoEm || revisadoEm, aberta = situacaoInicio({ ...concurso, revisadoEm: revisao }, new Date(revisao + 'T12:00:00-03:00')).grupo === 'abertas';
  return `<aside class="guia-situacao${aberta ? ' guia-situacao--aberta' : ''}" aria-label="Situação do concurso"><p><strong>Concurso ${e(de)}:</strong> ${e(concurso.faixa)}<small>Conferido em ${data(revisao)}.</small></p><a href="${e(destino[0])}">${destino[1]}</a></aside>`;
}
const sustentacao = v => /segundo/.test(v) ? v + ' de sustentação' : v;
/* Tabela de três colunas: teste, homens e mulheres. */
export function tabelaIndices(linhas, legenda, primeira = 'Teste') {
  return `<div class="editorial-table editorial-table--indices" role="region" aria-label="${e(legenda)}" tabindex="0"><table><caption>${e(legenda)}</caption><thead><tr><th scope="col">${e(primeira)}</th><th scope="col">Homens</th><th scope="col">Mulheres</th></tr></thead><tbody>${linhas.map(([nome, homens, mulheres, nota]) => `<tr><th scope="row">${nome}${nota ? `<small>${nota}</small>` : ''}</th><td>${e(homens)}</td><td>${e(mulheres)}</td></tr>`).join('')}</tbody></table></div>`;
}
export function linhasTaf({ taf }) {
  return [taf.barra && ['Barra fixa', sustentacao(taf.barra[0]), sustentacao(taf.barra[1])], taf.abdominal && ['Abdominal em 1 min', ...taf.abdominal],
    taf.corrida && ['Corrida', ...taf.corrida], taf.natacao && ['Natação', ...taf.natacao], ...(taf.outros || []).map(([n, ...v]) => [e(n), ...v])].filter(Boolean);
}
export const linkEdital = ed => `<a href="${e(ed.url)}" ${externo}>${e(ed.nome)} ↗</a>`;
export const totalEditais = Object.keys(EDITAIS).length;
