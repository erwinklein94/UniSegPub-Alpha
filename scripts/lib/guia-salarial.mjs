/* Monta os guias de salário a partir da tabela conferida de cada instituição.
   Ordem da página: resposta curta, tabela, materiais, dúvidas, leitura da tabela e fontes. */
import { fonteSegura, tipoValor, referenciaLinha } from '../../js/pages/comparador-modelo.js';
import { ANO, ARQUIVO_SOLDADOS } from './guias-salariais.mjs';
const e = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
const data = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v.split('-').reverse().join('/') : 'não informada';
export const moeda = v => Number(v).toLocaleString('pt-BR', { style:'currency', currency:'BRL' });
const maiuscula = t => t.charAt(0).toUpperCase() + t.slice(1);
const vigencia = l => l.vigencia_inicio || l.referencia_data || '';
const LIMITE_TABELA_ABERTA = 36;
/* Algumas fontes publicam os cargos em caixa alta. */
export function nomeCargo(cargo) {
  const [inicio, ...resto] = cargo.split(' — ');
  const nome = inicio === inicio.toUpperCase() && /[A-ZÀ-Ú]{4}/.test(inicio)
    ? maiuscula(inicio.split(' ').map(p => /^[IVX]+$/.test(p) ? p : p.toLowerCase()).join(' ')) : inicio;
  return [nome, ...resto].join(' — ');
}
const baseCargo = cargo => nomeCargo(cargo).split(/ — | - |, /)[0].replace(/ de (?:\d|Classe ).*$/, '').trim();
export function linhasDe(dados, cargo) {
  return dados.linhas.filter(l => cargo.endsWith('*') ? l.cargo.startsWith(cargo.slice(0, -1)) : l.cargo === cargo);
}
export function faixa(linhas) {
  const v = linhas.map(l => l.remuneracao), min = Math.min(...v), max = Math.max(...v);
  return min === max ? moeda(min) : `${moeda(min)} a ${moeda(max)}`;
}
const somenteSoldo = d => d.linhas.every(l => l.tipo_valor === 'soldo');
export const tituloGuia = (g, d) => `Salários ${g.titulo} ${ANO}: tabela${somenteSoldo(d) ? ' de soldo' : ''} por ${g.eixo}`;
/* Texto que aparece no Google: nome por extenso, valores reais e o tipo do valor quando ele é só uma parte do pagamento. */
export function descricaoGuia(g, d) {
  if (g.desc) return g.desc;
  const curto = r => r.replace(' · ', ', ').replace('Agente, escrivão e papiloscopista', 'agente').replace('Investigador, escrivão e papiloscopista', 'investigador').replace(/^(Agente|Inspetor|Investigador) e (escrivão|papiloscopista)/, '$1').replace('Oficial investigador e papiloscopista', 'oficial investigador').replace(/^./, x => x.toLowerCase());
  const itens = g.destaques.filter(([, r]) => !/alun/i.test(r)).map(([c, r]) => `${curto(r)} (${faixa(linhasDe(d, c))})`);
  const parcial = d.linhas.every(l => l.tipo_valor === 'soldo') ? ', só o soldo' : d.linhas.every(l => /b[aá]sico/i.test(tipoValor(l))) ? ', vencimento básico' : '';
  const inicio = `${parcial === ', só o soldo' ? 'Soldo' : 'Salário'} ${g.nome.startsWith('Corpo') ? 'do' : 'da'} ${g.nome} em ${ANO}${parcial.replace(', só o soldo', '')}`;
  const opcoes = [`${inicio}: ${itens[0]} a ${itens.at(-1)}. Tabela por ${g.eixo}, vigência e fonte oficial.`, `${inicio}: ${itens[0]} a ${itens.at(-1)}. Tabela completa e fonte.`,
    `${inicio}: ${itens[0]}. Tabela por ${g.eixo}, vigência e fonte oficial.`, `${inicio}: ${itens[0]}. Veja a tabela completa e a fonte oficial.`, `${inicio}: tabela por ${g.eixo}, vigência e fonte oficial.`];
  return (opcoes.find(t => t.length <= 160) || opcoes.at(-1)).replace(/\u00a0/g, ' ');
}
/* Primeiro valor do guia fora do período de curso, usado nas listas de links. */
export function entradaGuia(g, d) {
  const [cargo, rotulo] = g.destaques.find(([, r]) => !/alun/i.test(r)), l = linhasDe(d, cargo);
  return `${rotulo}: ${faixa(l)}${l[0].tipo_valor === 'soldo' ? ' (só o soldo)' : /b[aá]sico/i.test(tipoValor(l[0])) ? ' (vencimento básico)' : ''}`;
}
const TIPO = { 'policial militar':'Polícia militar', 'policial civil':'Polícia civil', 'policial penal':'Polícia penal', 'bombeiro militar':'Bombeiros' };
/* Cartões da página inicial, com o valor de entrada de cada tabela. */
export function cartoesInicio(ids, guias, lerDados) {
  return ids.map(id => { const g = guias.find(x => x.id === id), d = lerDados(id);
    return `          <a class="usp-consulta-card" href="artigos/${g.arquivo}"><small>${e(TIPO[g.quem] || 'Carreira federal')}${d.uf ? ' · ' + e(d.uf) : ''}</small><h3>Salários ${e(g.titulo)} ${ANO}</h3><p>${e(entradaGuia(g, d))}</p><strong>Ver a tabela <span aria-hidden="true">→</span></strong></a>`; }).join('\n')
    + `\n          <a class="usp-consulta-card" href="artigos/${ARQUIVO_SOLDADOS}"><small>Polícias militares</small><h3>Soldado da PM por estado</h3><p>Os valores dos 26 estados e do DF em uma só página.</p><strong>Ver a tabela <span aria-hidden="true">→</span></strong></a>`;
}
/* Lista completa de guias na página de remuneração. */
export const linksGuias = guias => `          <ul class="remu-guia-links">${[...guias].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).map(g => `<li><a data-guia-inst="${g.id}" href="artigos/${g.arquivo}">Salários ${e(g.titulo)}</a></li>`).join('')}</ul>`;
const militar = g => /militar/.test(g.quem);
function tabela(g, i, d) {
  const chave = l => `${tipoValor(l)}|${vigencia(l)}`;
  const uniforme = new Set(d.linhas.map(chave)).size === 1;
  const contagem = new Map();
  d.linhas.forEach(l => contagem.set(l.benefDesc, (contagem.get(l.benefDesc) || 0) + 1));
  const notaGeral = [...contagem].sort((a, b) => b[1] - a[1])[0][0];
  const linhas = militar(g) ? [...d.linhas].sort((a, b) => a.remuneracao - b.remuneracao) : d.linhas;
  const linha = l => `<tr data-linha-referencia><th scope="row">${e(nomeCargo(l.cargo))}${l.benefDesc !== notaGeral ? `<small>${e(l.benefDesc)}</small>` : ''}</th><td>${moeda(l.remuneracao)}${referenciaLinha(d, l, d.revisao_dados.data).confirmada ? '' : '<small>Vigência a confirmar</small>'}</td>${uniforme ? '' : `<td>${e(tipoValor(l))}<small>Vigência: ${data(vigencia(l))}</small></td>`}</tr>`;
  const montar = (corpo, legenda, extra) => `<div class="editorial-table editorial-table--guia" role="region" aria-label="${e(legenda)}" tabindex="0"><table><caption>${e(legenda)}</caption><thead><tr><th scope="col">Cargo e posição</th><th scope="col">Valor bruto</th>${extra ? `<th scope="col">${extra}</th>` : ''}</tr></thead><tbody>${corpo}</tbody></table></div>`;
  const completa = montar(linhas.map(linha).join(''), `Tabela salarial ${g.de} em ${ANO} · ${d.linhas.length} posições`, uniforme ? '' : 'Tipo e período');
  const criterios = [...new Set(d.linhas.map(l => l.criterio).filter(Boolean))];
  const nota = `<p class="guia-nota">${uniforme ? `<strong>${e(tipoValor(d.linhas[0]))}.</strong> Vigência: ${data(vigencia(d.linhas[0]))}. ` : ''}${criterios.length === 1 ? e(criterios[0]) + ' ' : ''}${e(notaGeral)}</p>`;
  if (d.linhas.length <= LIMITE_TABELA_ABERTA) return completa + nota;
  const grupos = new Map();
  linhas.forEach(l => { const b = baseCargo(l.cargo); grupos.set(b, [...(grupos.get(b) || []), l]); });
  const resumo = montar([...grupos].map(([cargo, ls]) => `<tr><th scope="row">${e(cargo)}<small>${ls.length === 1 ? '1 posição' : ls.length + ' posições'}</small></th><td>${faixa(ls)}</td></tr>`).join(''), `Menor e maior valor por cargo ${g.de} em ${ANO}`, '');
  return `${resumo}${nota}<details class="guia-completa"><summary>Ver as ${d.linhas.length} posições da tabela completa</summary>${completa}</details>`;
}
function perguntas(g, d) {
  const artigo = g.de.startsWith('do ') ? 'do' : 'da', valores = [...d.linhas].sort((a, b) => a.remuneracao - b.remuneracao), maior = valores.at(-1);
  const alunos = d.linhas.filter(l => /alun[oa]|cadete/i.test(l.cargo));
  const pracas = d.linhas.filter(l => /soldado|cabo|sargento|subtenente/i.test(l.cargo) && !/alun/i.test(l.cargo)), oficiais = d.linhas.filter(l => /tenente|capitão|major|coronel/i.test(l.cargo) && !/subtenente|alun|cadete|aspirante/i.test(l.cargo));
  const notas = [...new Set(d.linhas.map(l => l.benefDesc))][0], ultima = d.linhas.map(vigencia).sort().at(-1);
  const itens = [];
  if (militar(g) && pracas.length && oficiais.length) itens.push([`Qual é a diferença de salário entre praças e oficiais ${g.de}?`, `Entre as praças, de soldado a subtenente, a tabela vai de ${faixa(pracas)}. Entre os oficiais, de tenente a coronel, vai de ${faixa(oficiais)}. São carreiras com formas de ingresso diferentes: confira no edital qual delas está sendo oferecida.`]);
  if (alunos.length) itens.push([`Quem está no curso de formação ${g.de} recebe salário?`, `A tabela conferida traz ${alunos.length === 1 ? 'uma referência' : 'referências'} para o período de curso: ${alunos.length <= 4 ? alunos.map(l => `${nomeCargo(l.cargo)}, ${moeda(l.remuneracao)}`).join('; ') : `de ${faixa(alunos)}, conforme o curso e o ano`}. Esse valor é diferente do pago depois da formatura.`]);
  itens.push([`O valor da tabela é bruto ou líquido?`, `É bruto. O valor líquido depende de previdência, imposto de renda, dependentes e outros descontos de cada pessoa, e por isso não é calculado aqui.`]);
  itens.push([`O que não está incluído nos valores?`, notas]);
  itens.push([`Qual é o maior salário na tabela ${g.de}?`, `${nomeCargo(maior.cargo)}, com ${moeda(maior.remuneracao)}. É uma posição do fim da carreira ou de comando, e não o valor de quem acabou de entrar.`]);
  itens.push([`Qual será o salário ${g.de} em ${+ANO + 1}?`, `Na última conferência, em ${data(d.revisao_dados.data)}, a tabela usada aqui valia desde ${data(ultima)}. Um valor novo depende de lei ou ato oficial. Antes de usar estes números em ${+ANO + 1}, confirme na fonte oficial indicada no fim da página.`]);
  return [...itens, ...(g.faq || [])];
}
export const secaoOfertas = ({ inst = '', uf = '', titulo, texto }) => `<section class="inst-card inst-wide ofertas" id="materiais" data-ofertas data-inst="${e(inst)}" data-uf="${e(uf)}" aria-labelledby="materiais-titulo"><p class="ofertas-aviso">Publicidade · links de afiliado</p><h2 id="materiais-titulo">${e(titulo)}</h2><p>${e(texto)}</p><div class="ofertas-grade" data-ofertas-grade></div><p class="ofertas-rodape"><a class="ofertas-todas" href="/produtos.html${inst ? '?inst=' + e(inst) : ''}">Ver todos os cursos e materiais →</a><small>Podemos receber comissão pela compra, sem custo a mais para você. O pagamento é feito na loja. Compras pela internet têm 7 dias para arrependimento (art. 49 do Código de Defesa do Consumidor).</small></p></section>`;
export function relacionados(g, todos) {
  const familia = x => x.quem, uf = x => x.uf;
  const outros = todos.filter(x => x.id !== g.id);
  const lista = [...outros.filter(x => uf(x) === uf(g)), ...outros.filter(x => uf(x) !== uf(g) && familia(x) === familia(g))];
  // Quem tem poucos parentes diretos recebe os guias federais e os de polícia civil como complemento.
  return [...new Set([...lista.slice(0, 6), ...outros.filter(x => x.uf === 'BR'), ...outros.filter(x => x.quem === 'policial civil')])].slice(0, 6);
}
export function conteudoGuia(g, i, d, todos, atualizado) {
  const conferida = d.revisao_dados.situacao === 'conferida';
  const fontes = [...new Map(d.linhas.filter(l => fonteSegura(l.fonteUrl)).map(l => [fonteSegura(l.fonteUrl), l.fonteNome || 'Documento de referência'])).entries()].map(([url, nome]) => [nome, url]);
  (g.fontes || []).forEach(([nome, url]) => { if (!fontes.some(f => f[1] === url)) fontes.push([nome, url]); });
  const cards = g.destaques.map(([cargo, rotulo]) => `<div><dt>${e(rotulo)}</dt><dd>${faixa(linhasDe(d, cargo))}</dd></div>`).join('');
  const tipo = tipoValor(d.linhas[0]).toLowerCase();
  const secoes = (g.secoes || []).map(([t, ...ps]) => `<section class="inst-card inst-wide"><h2>${e(t)}</h2>${ps.map(p => `<p>${e(p)}</p>`).join('')}</section>`).join('');
  return `<nav class="guia-caminho" aria-label="Caminho da página"><a href="/">Início</a> <span aria-hidden="true">/</span> <a href="/artigos/">Salários</a> <span aria-hidden="true">/</span> <span aria-current="page">${e(g.titulo)}</span></nav><h1>${e(tituloGuia(g, d))}</h1><p class="inst-lead">${e(g.texto)}</p>
<section class="guia-resumo" aria-labelledby="resumo-titulo"><h2 id="resumo-titulo">Quanto ganha um ${e(g.quem)} ${e(g.de)} em ${ANO}?</h2><dl>${cards}</dl><p>Valores brutos (${e(tipo)}). ${conferida ? `Tabela conferida em documento oficial em <time datetime="${d.revisao_dados.data}">${data(d.revisao_dados.data)}</time>.` : 'Vigência atual a confirmar.'}</p><p class="guia-atalhos"><a href="#tabela">Ver a tabela</a><a href="#materiais">Materiais de estudo</a><a href="#duvidas">Dúvidas</a></p></section>
<div class="inst-grid"><section class="inst-card inst-wide" id="tabela"><h2>Tabela salarial ${e(g.de)} ${ANO}</h2>${tabela(g, i, d)}<p><a href="/remuneracao.html?inst=${g.id}">Filtrar cargos na consulta de remuneração →</a></p></section>
${secaoOfertas({ inst: g.id, uf: i.uf, titulo: `Vai prestar concurso? Comece a estudar por aqui`, texto: `Cursos, apostilas e itens de treino para quem estuda para ${g.de.startsWith('do ') ? 'o' : 'a'} ${g.de.replace(/^d[ao] /, '')} e outras carreiras policiais.` })}
<section class="inst-card inst-wide" id="duvidas"><h2>Dúvidas sobre o salário ${e(g.de)}</h2>${perguntas(g, d).map(([q, r]) => `<h3>${e(q)}</h3><p>${e(r)}</p>`).join('')}</section>
${secoes}${g.contexto ? `<section class="inst-card inst-wide"><h2>Como ler a tabela ${e(g.de)}</h2><p>${e(g.contexto)}</p><p>Para comparar com outra instituição, use a mesma etapa da carreira e o mesmo tipo de valor no <a href="/comparar-carreiras.html?inst=${g.id}">comparador de carreiras</a>. O <a href="/artigos/como-comparar-remuneracao.html">guia de leitura das tabelas</a> explica a diferença entre subsídio, soldo, vencimento e remuneração.</p></section>` : ''}
<section class="inst-card inst-wide"><h2>Concurso ${e(g.de)}</h2><p>Os cargos desta tabela não significam inscrições abertas. Vagas, idade, escolaridade, etapas e remuneração inicial são definidas em cada edital.</p><p><a href="/concursos.html?inst=${g.id}">Acompanhar o concurso ${e(g.de)} →</a></p></section>
<section class="inst-card inst-wide" id="fontes"><h2>Fontes oficiais e correções</h2><ul>${fontes.map(([nome, url]) => `<li><a href="${e(url)}" target="_blank" rel="noopener noreferrer">${e(nome)} ↗</a></li>`).join('')}</ul><p>${e(d.revisao_dados.nota)}</p><p>Encontrou diferença? Envie o cargo, o trecho e o documento oficial pelo <a href="/contato.html">canal de correções</a>. Veja também <a href="/metodologia.html">como os dados são conferidos</a>. O portal é independente e não representa a instituição.</p></section>
<section class="inst-card inst-wide guia-relacionados"><h2>Compare com outras carreiras</h2><ul>${relacionados({ ...g, uf: i.uf }, todos).map(r => `<li><a href="${r.arquivo}">Salários ${e(r.titulo)}</a></li>`).join('')}</ul><p><a href="${ARQUIVO_SOLDADOS}">Salário de soldado da PM em cada estado</a> · <a href="/artigos/">Todos os guias de salário</a></p></section></div>
<p class="inst-note">Por Universo Segurança Pública. Publicado em <time datetime="${g.publicado}">${data(g.publicado)}</time> e atualizado em <time datetime="${atualizado}">${data(atualizado)}</time>.</p>`;
}
/* Estados com etapa legal já prevista, mas ainda não conferida em tabela oficial. */
const AVISOS_SOLDADO = { pmam: 'Há etapa prevista em lei para 01/11/2026, ainda não conferida.', pmes: 'Há etapa prevista para dezembro de 2026, ainda não conferida.', pmms: 'O menor e o maior valor incluem os quadros com e sem acordo.' };
/* Página que reúne o soldado das 27 polícias militares, separando soldo de remuneração. */
export function conteudoSoldados(itens, guias) {
  const linhas = itens.map(({ i, d }) => {
    const ls = d.linhas.filter(l => /^soldado/i.test(l.cargo) && !/alun/i.test(l.cargo));
    if (!ls.length) throw Error('Sem soldado em ' + i.id);
    return { i, ls, soldo: ls.every(l => l.tipo_valor === 'soldo'), guia: guias.find(g => g.id === i.id) };
  });
  const montar = (lista, legenda) => `<div class="editorial-table editorial-table--guia" role="region" aria-label="${e(legenda)}" tabindex="0"><table><caption>${e(legenda)}</caption><thead><tr><th scope="col">Estado</th><th scope="col">Soldado</th></tr></thead><tbody>${lista.map(({ i, ls, guia }) => `<tr><th scope="row">${e(i.estado)}<small><a href="${guia ? guia.arquivo : '/remuneracao.html?inst=' + i.id}">${e(i.sigla)}: ver tabela</a></small></th><td>${faixa(ls)}<small>${e(tipoValor(ls[0]))} · desde ${data(ls.map(vigencia).sort().at(-1))}${AVISOS_SOLDADO[i.id] ? '. ' + e(AVISOS_SOLDADO[i.id]) : ''}</small></td></tr>`).join('')}</tbody></table></div>`;
  const total = linhas.filter(l => !l.soldo), soldo = linhas.filter(l => l.soldo);
  return { total: total.length, soldo: soldo.length, estados: linhas.length, html: { total: montar(total, `Soldado da Polícia Militar por estado · subsídio ou remuneração`), soldo: montar(soldo, `Soldado da Polícia Militar por estado · somente soldo`) } };
}
