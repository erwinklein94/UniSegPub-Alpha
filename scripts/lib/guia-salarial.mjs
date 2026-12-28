/* Monta os guias de salário a partir da tabela conferida de cada instituição.
   Ordem da página: resposta curta, situação do concurso, uma oferta, como a carreira funciona, tabela, materiais, dúvidas, leitura da tabela,
   última prova, itens para o serviço e fontes. */
import { fonteSegura, tipoValor, referenciaLinha } from '../../js/pages/comparador-modelo.js';
import { ANO, ARQUIVO_SOLDADOS, PERIODO } from './guias-salariais.mjs';
import { EDITAIS } from './editais.mjs';
import { ARQUIVO_ENXOVAL, ARQUIVO_PROVAS, ARQUIVO_TAF, botaoCompartilhar, data, e, externo, faixaConcurso, linhaOferta, linhaOfertaTopo, linhasTaf, linkEdital, maiuscula, secaoOfertas, secaoServico, tabelaIndices, totalEditais } from './blocos.mjs';
export const moeda = v => Number(v).toLocaleString('pt-BR', { style:'currency', currency:'BRL' });
const vigencia = l => l.vigencia_inicio || l.referencia_data || '';
const LIMITE_TABELA_ABERTA = 36;
/* Algumas fontes publicam os cargos em caixa alta, sem acento e com a lei e a jornada junto do nome. */
const ESCRITA = { policia: 'polícia', escrivao: 'escrivão', capitao: 'capitão', 'sub-tenente': 'subtenente', subst: 'substituto', medico: 'médico', tecnico: 'técnico' };
const CLASSE = { SUB: 'classe substituto', ESP: 'classe especial', SEN: 'classe sênior' };
export function nomeCargo(cargo) {
  const [inicio, ...resto] = cargo.replace(/[ /]LC ?\d+(?:\/\d+)?/g, '').replace(/ \(40H\)/g, '').split(' — ');
  const nome = inicio === inicio.toUpperCase() && /[A-ZÀ-Ú]{4}/.test(inicio)
    ? maiuscula(inicio.split(' ').map(p => /^(?:[IVX]+|CF[OSP])$/.test(p) ? p : ESCRITA[p.toLowerCase()] || p.toLowerCase()).join(' ').replace('tenente coronel', 'tenente-coronel').replace('aspirante oficial', 'aspirante a oficial'))
    : inicio.replace(/^Sub-Tenente/, 'Subtenente').replace(/^Tenente Coronel/, 'Tenente-Coronel');
  return [nome, ...resto.map(r => r.replace(/^nível CL (SUB|ESP|SEN)$/, (_, c) => CLASSE[c]).replace(/^nível (\dª) CLA$/, '$1 classe').replace(/^classe ESP$/, 'classe especial'))].join(' — ');
}
/* Quadros que a lei publica em separado para o mesmo cargo: não podem virar uma faixa só. */
const quadro = cargo => (/(?:com|sem) acordo|regime de (?:subsídio|remuneração)/i.exec(cargo) || [''])[0].toLowerCase();
const baseCargo = cargo => [nomeCargo(cargo).split(/ — | - |, /)[0].replace(/ de (?:\d|Classe ).*$/, '').trim(), quadro(cargo)].filter(Boolean).join(', ');
export function linhasDe(dados, cargo) {
  return dados.linhas.filter(l => cargo.endsWith('*') ? l.cargo.startsWith(cargo.slice(0, -1)) : l.cargo === cargo);
}
export function faixa(linhas) {
  const v = linhas.map(l => l.remuneracao), min = Math.min(...v), max = Math.max(...v);
  return min === max ? moeda(min) : `${moeda(min)} a ${moeda(max)}`;
}
const somenteSoldo = d => d.linhas.every(l => l.tipo_valor === 'soldo');
export const tituloGuia = (g, d) => `Salários ${g.titulo} ${PERIODO}: tabela${somenteSoldo(d) ? ' de soldo' : ''} por ${g.eixo}`;
/* Texto que aparece no Google: nome por extenso, valores reais e o tipo do valor quando ele é só uma parte do pagamento. */
export function descricaoGuia(g, d) {
  if (g.desc) return g.desc;
  const curto = r => r.replace(' · ', ', ').replace('Agente, escrivão e papiloscopista', 'agente').replace('Investigador, escrivão e papiloscopista', 'investigador').replace(/^(Agente|Inspetor|Investigador) e (escrivão|papiloscopista)/, '$1').replace('Oficial investigador e papiloscopista', 'oficial investigador').replace(/^./, x => x.toLowerCase());
  const itens = g.destaques.filter(([, r]) => !/alun/i.test(r)).map(([c, r]) => `${curto(r)} (${faixa(linhasDe(d, c))})`);
  const parcial = d.linhas.every(l => l.tipo_valor === 'soldo') ? ', só o soldo' : d.linhas.every(l => /b[aá]sico/i.test(tipoValor(l))) ? ', vencimento básico' : '';
  const inicio = `${parcial === ', só o soldo' ? 'Soldo' : 'Salário'} ${g.nome.startsWith('Corpo') ? 'do' : 'da'} ${g.nome} em ${PERIODO}${parcial.replace(', só o soldo', '')}`;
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
    return `          <a class="usp-consulta-card" href="artigos/${g.arquivo}"><small>${e(TIPO[g.quem] || 'Carreira federal')}${d.uf ? ' · ' + e(d.uf) : ''}</small><h3>Salários ${e(g.titulo)} ${PERIODO}</h3><p>${e(entradaGuia(g, d))}</p><strong>Ver a tabela <span aria-hidden="true">→</span></strong></a>`; }).join('\n')
    + `\n          <a class="usp-consulta-card" href="artigos/${ARQUIVO_SOLDADOS}"><small>Polícias militares</small><h3>Soldado da PM por estado</h3><p>Os valores dos 26 estados e do DF em uma só página.</p><strong>Ver a tabela <span aria-hidden="true">→</span></strong></a>`;
}
/* Lista completa de guias na página de remuneração. */
export const linksGuias = guias => `          <ul class="remu-guia-links">${[...guias].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).map(g => `<li><a data-guia-inst="${g.id}" href="artigos/${g.arquivo}">Salários ${e(g.titulo)}</a></li>`).join('')}</ul>`;
const militar = g => /militar/.test(g.quem);
/* Observação mais repetida na tabela. O guia pode trazer a mesma informação em linguagem simples (g.fora). */
function notaComum(d) {
  const contagem = new Map();
  d.linhas.forEach(l => contagem.set(l.benefDesc, (contagem.get(l.benefDesc) || 0) + 1));
  const [nota, vezes] = [...contagem].sort((a, b) => b[1] - a[1])[0];
  // Quando cada linha tem a sua observação, nenhuma é geral: todas aparecem na tabela.
  return vezes > 1 || d.linhas.length === 1 ? nota : '';
}
function tabela(g, i, d) {
  const chave = l => `${tipoValor(l)}|${vigencia(l)}`;
  // Valor lido em edital leva a própria data na observação do cargo e não muda a leitura do resto da tabela.
  const daLei = d.linhas.filter(l => l.vigencia_inicio), base = daLei.length ? daLei : d.linhas, uniforme = new Set(base.map(chave)).size === 1;
  const notaGeral = notaComum(d);
  // Praças e oficiais vão do menor ao maior valor. Nas civis vale a ordem da fonte, salvo quando ela vem embaralhada (g.ordenar).
  const ordemCargo = [...new Set(d.linhas.map(l => baseCargo(l.cargo)))];
  const linhas = militar(g) ? [...d.linhas].sort((a, b) => a.remuneracao - b.remuneracao)
    : g.ordenar ? [...d.linhas].sort((a, b) => ordemCargo.indexOf(baseCargo(a.cargo)) - ordemCargo.indexOf(baseCargo(b.cargo)) || a.remuneracao - b.remuneracao) : d.linhas;
  const linha = l => `<tr data-linha-referencia><th scope="row">${e(nomeCargo(l.cargo))}${l.benefDesc !== notaGeral ? `<small>${e(l.benefDesc)}</small>` : ''}</th><td>${moeda(l.remuneracao)}${referenciaLinha(d, l, d.revisao_dados.data).confirmada ? '' : '<small>Vigência a confirmar</small>'}</td>${uniforme ? '' : `<td>${e(tipoValor(l))}<small>Vigência: ${data(vigencia(l))}</small></td>`}</tr>`;
  const montar = (corpo, legenda, extra) => `<div class="editorial-table editorial-table--guia" role="region" aria-label="${e(legenda)}" tabindex="0"><table><caption>${e(legenda)}</caption><thead><tr><th scope="col">Cargo e posição</th><th scope="col">Valor bruto</th>${extra ? `<th scope="col">${extra}</th>` : ''}</tr></thead><tbody>${corpo}</tbody></table></div>`;
  const completa = montar(linhas.map(linha).join(''), `Tabela salarial ${g.de} em ${ANO} · ${d.linhas.length} posições`, uniforme ? '' : 'Tipo e período');
  const criterios = [...new Set(d.linhas.map(l => l.criterio).filter(Boolean))];
  const nota = `<p class="guia-nota">${uniforme ? `<strong>${e(tipoValor(base[0]))}.</strong> Vigência: ${data(vigencia(base[0]))}. ` : ''}${criterios.length === 1 ? e(criterios[0]) + ' ' : ''}${e(g.fora || notaGeral)}</p>`;
  if (d.linhas.length <= LIMITE_TABELA_ABERTA) return completa + nota;
  const grupos = new Map();
  linhas.forEach(l => { const b = baseCargo(l.cargo); grupos.set(b, [...(grupos.get(b) || []), l]); });
  const porQuadro = militar(g) ? [...grupos].sort(([, a], [, b]) => quadro(a[0].cargo).localeCompare(quadro(b[0].cargo))) : [...grupos];
  const resumo = montar(porQuadro.map(([cargo, ls]) => `<tr><th scope="row">${e(cargo)}<small>${ls.length === 1 ? '1 posição' : ls.length + ' posições'}</small></th><td>${faixa(ls)}</td></tr>`).join(''), `Menor e maior valor por cargo ${g.de} em ${ANO}`, '');
  return `${resumo}${nota}<details class="guia-completa"><summary>Ver as ${d.linhas.length} posições da tabela completa</summary>${completa}</details>`;
}
const PAPEL = { 'policial militar':'soldado', 'bombeiro militar':'soldado', 'policial penal':'policial penal', 'policial rodoviário federal':'policial rodoviário federal' };
/* Responde na primeira linha o que a pessoa digitou na busca: "quanto ganha um soldado da PMMG". */
function respostaDireta(g, d) {
  const cargos = g.destaques.filter(([, r]) => !/alun/i.test(r)), [cargo, rotulo] = cargos[0], [nome, posicao] = rotulo.split(' · ');
  const papel = PAPEL[g.quem] || nome.split(/,| e /)[0].toLowerCase(), linhas = linhasDe(d, cargo), valor = faixa(linhas), varia = / a R/.test(valor);
  const onde = posicao ? `, na referência ${posicao}` : nome.toLowerCase() !== papel ? `, como ${nome.charAt(0).toLowerCase() + nome.slice(1)}` : '';
  const parcela = linhas[0].tipo_valor === 'soldo' ? ' Esse número é só o soldo: gratificações entram à parte.' : /b[aá]sico/i.test(tipoValor(linhas[0])) ? ' Esse número é só o vencimento básico: outras parcelas entram à parte.' : '';
  const aluno = g.destaques.find(([, r]) => /alun/i.test(r)), [ultimo, nomeUltimo] = cargos.at(-1);
  const [mesmo, posicao2] = (cargos[1]?.[1] || '').split(' · '), outra = posicao2 && mesmo === nome && cargos.length > 2 ? ` Na referência ${posicao2}, é de ${faixa(linhasDe(d, cargos[1][0]))}.` : '';
  return [`Quanto ganha um ${papel} ${g.de}?`, `O valor bruto é de ${valor} por mês${onde}${varia ? ', conforme a posição na tabela' : ''}.${outra}${parcela}${aluno ? ` Durante o curso de formação, é de ${faixa(linhasDe(d, aluno[0]))}.` : ''} A tabela chega a ${faixa(linhasDe(d, ultimo)).split(' a R').map((v, i) => i ? 'R' + v : v).at(-1)} (${nomeUltimo.replace(' · ', ', ')}).`];
}
function perguntas(g, d) {
  const artigo = g.de.startsWith('do ') ? 'do' : 'da', valores = [...d.linhas].sort((a, b) => a.remuneracao - b.remuneracao), maior = valores.at(-1);
  const doTipo = (sim, nao) => d.linhas.filter(l => { const c = nomeCargo(l.cargo); return sim.test(c) && !nao?.test(c); });
  const alunos = doTipo(/alun[oa]|cadete/i), pracas = doTipo(/soldado|cabo|sargento|subtenente/i, /alun/i), oficiais = doTipo(/tenente|capitão|major|coronel/i, /subtenente|alun|cadete|aspirante/i);
  const juntos = d.linhas.some(l => quadro(l.cargo)) ? ', juntando os dois quadros da lei' : '', ultima = d.linhas.map(vigencia).sort().at(-1);
  const itens = [respostaDireta(g, d)];
  if (militar(g) && pracas.length && oficiais.length) itens.push([`Qual é a diferença de salário entre praças e oficiais ${g.de}?`, `Entre as praças, de soldado a subtenente, a tabela vai de ${faixa(pracas)}${juntos}. Entre os oficiais, de tenente a coronel, vai de ${faixa(oficiais)}. São carreiras com formas de ingresso diferentes: confira no edital qual delas está sendo oferecida.`]);
  if (alunos.length) itens.push([`Quem está no curso de formação ${g.de} recebe salário?`, `A tabela conferida traz ${alunos.length === 1 ? 'uma referência' : 'referências'} para o período de curso: ${alunos.length <= 4 ? alunos.map(l => `${nomeCargo(l.cargo)}, ${moeda(l.remuneracao)}`).join('; ') : `de ${faixa(alunos)}, conforme o curso e o ano`}. Esse valor é diferente do pago depois da formatura.`]);
  itens.push([`O valor da tabela é bruto ou líquido?`, `É bruto. O valor líquido depende de previdência, imposto de renda, dependentes e outros descontos de cada pessoa, e por isso não é calculado aqui.`]);
  itens.push([`O que não está incluído nos valores?`, g.fora || notaComum(d)]);
  itens.push([`Qual é o maior salário na tabela ${g.de}?`, `${nomeCargo(maior.cargo)}, com ${moeda(maior.remuneracao)}. É uma posição do fim da carreira ou de comando, e não o valor de quem acabou de entrar.`]);
  itens.push([`Qual é o salário ${g.de} em ${+ANO + 1}?`, g.futuro || `Até sair uma nova lei ou tabela oficial, continua valendo a tabela desta página, em vigor desde ${data(ultima)}. Na última conferência, em ${data(d.revisao_dados.data)}, não localizamos valor oficial novo para ${+ANO + 1}. Quando houver, esta página será atualizada.`]);
  return [...itens, ...(g.faq || [])];
}
export function relacionados(g, todos) {
  const familia = x => x.quem, uf = x => x.uf;
  const outros = todos.filter(x => x.id !== g.id);
  const lista = [...outros.filter(x => uf(x) === uf(g)), ...outros.filter(x => uf(x) !== uf(g) && familia(x) === familia(g))];
  // Quem tem poucos parentes diretos recebe os guias federais e os de polícia civil como complemento.
  return [...new Set([...lista.slice(0, 6), ...outros.filter(x => x.uf === 'BR'), ...outros.filter(x => x.quem === 'policial civil')])].slice(0, 6);
}
/* Situação do dia, última prova com edital oficial e teste físico da instituição. */
function secaoConcurso(g, concurso, revisadoEm) {
  const ed = EDITAIS[g.edital || g.id], outra = g.edital ? `${ed.sigla}, ` : '', situacao = concurso?.faixa
    ? `<p><strong>Situação em ${data(concurso.revisadoEm || revisadoEm)}:</strong> ${e(concurso.faixa)} Fonte: <a href="${e(concurso.fonte)}" ${externo}>${e(concurso.fonteNome)} ↗</a>.</p>`
    : '<p>Os cargos desta tabela não significam inscrições abertas. Vagas, idade, escolaridade, etapas e remuneração inicial são definidas em cada edital.</p>';
  const comparar = `<a href="${ARQUIVO_TAF}">teste físico em ${totalEditais} concursos policiais</a>`, provas = `<a href="${ARQUIVO_PROVAS}">quantas questões e que nota mínima cada prova pediu</a>`;
  const prova = ed ? `<h3>Última prova que conferimos no edital: ${outra}${e(ed.cargo)} (${ed.ano})</h3><p>Banca ${e(ed.prova.banca)}, ${e(ed.prova.questoes)} de ${e(ed.prova.tipo.toLowerCase())}. Mínimo para continuar: ${e(ed.prova.minimo)}. ${e(ed.prova.detalhe)}</p>${linhaOferta}<h3>Teste físico do mesmo edital</h3>${tabelaIndices(linhasTaf(ed), `Índices mínimos do TAF ${g.edital ? 'da ' + ed.sigla : g.de} · ${ed.cargo}, ${ed.ano}`)}<p class="guia-nota">${e(ed.taf.regra)} Fonte: ${linkEdital(ed)}. O próximo edital pode mudar estes números.</p><p>Compare o ${comparar} e veja ${provas}.</p>`
    : `${linhaOferta}<p>Para ter uma ideia do que costuma ser cobrado, compare o ${comparar} e veja ${provas}.</p>`;
  return `<section class="inst-card inst-wide" id="concurso"><h2>Concurso ${e(g.de)}</h2>${situacao}${prova}<p>${concurso?.pagina ? `<a href="${e(concurso.pagina)}"><strong>Ler o guia do concurso ${e(g.de)} →</strong></a> · ` : ''}<a href="/concursos.html?inst=${g.id}">Acompanhar ${concurso?.pagina ? 'os outros concursos' : 'o concurso ' + e(g.de)} →</a>${militar(g) ? ` · <a href="${ARQUIVO_ENXOVAL}">Enxoval do curso de formação →</a>` : ''}</p></section>`;
}
export function conteudoGuia(g, i, d, todos, atualizado, concurso, revisadoEm) {
  const conferida = d.revisao_dados.situacao === 'conferida';
  const fontes = [...new Map(d.linhas.filter(l => fonteSegura(l.fonteUrl)).map(l => [fonteSegura(l.fonteUrl), l.fonteNome || 'Documento de referência'])).entries()].map(([url, nome]) => [nome, url]);
  (g.fontes || []).forEach(([nome, url]) => { if (!fontes.some(f => f[1] === url)) fontes.push([nome, url]); });
  const cards = g.destaques.map(([cargo, rotulo]) => `<div><dt>${e(rotulo)}</dt><dd>${faixa(linhasDe(d, cargo))}</dd></div>`).join('');
  const tipo = [...new Set(g.destaques.flatMap(([cargo]) => linhasDe(d, cargo).map(tipoValor)))].join(' e ').toLowerCase(), semArtigo = g.de.replace(/^d[ao] /, ''), compartilhar = rotulo => botaoCompartilhar({ arquivo: g.arquivo, titulo: tituloGuia(g, d), rotulo });
  const secoes = (g.secoes || []).map(([t, ...ps]) => `<section class="inst-card inst-wide"><h2>${e(t)}</h2>${ps.map(p => `<p>${e(p)}</p>`).join('')}</section>`).join('');
  return `<nav class="guia-caminho" aria-label="Caminho da página"><a href="/">Início</a> <span aria-hidden="true">/</span> <a href="/artigos/">Salários</a> <span aria-hidden="true">/</span> <span aria-current="page">${e(g.titulo)}</span></nav><h1>${e(tituloGuia(g, d))}</h1>
<section class="guia-resumo" aria-labelledby="resumo-titulo"><h2 id="resumo-titulo">Quanto ganha um ${e(g.quem)} ${e(g.de)}?</h2><dl>${cards}</dl><p>Valores brutos (${e(tipo)}). ${conferida ? `Tabela conferida em documento oficial em <time datetime="${d.revisao_dados.data}">${data(d.revisao_dados.data)}</time>. ${e(g.validade || `Ela segue valendo em ${+ANO + 1} enquanto não houver nova lei.`)}` : 'Vigência atual a confirmar.'}</p><p class="guia-atalhos"><a href="#tabela">Ver a tabela</a><a href="#materiais">Materiais de estudo</a><a href="#concurso">Prova e teste físico</a>${compartilhar('Enviar no WhatsApp')}</p></section>
${faixaConcurso(concurso, g.de, revisadoEm)}${linhaOfertaTopo}<p class="inst-lead">${e(g.texto)}</p><div class="inst-grid"><section class="inst-card inst-wide" id="tabela"><h2>Tabela salarial ${e(g.de)} ${PERIODO}</h2>${tabela(g, i, d)}<p><a href="/remuneracao.html?inst=${g.id}">Filtrar cargos na consulta de remuneração →</a></p><p class="guia-enviar">Conhece alguém que vai prestar esse concurso? ${compartilhar('Enviar a tabela no WhatsApp')}</p></section>
${secaoOfertas({ inst: g.id, uf: i.uf, sigla: semArtigo, titulo: `Vai prestar concurso para ${g.de.startsWith('do ') ? 'o' : 'a'} ${semArtigo}? Comece por aqui`, texto: 'Um curso para estudar e um item para treinar o teste físico, com o que cada um traz e o que falta.' })}
<section class="inst-card inst-wide" id="duvidas"><h2>Dúvidas sobre o salário ${e(g.de)}</h2>${perguntas(g, d).map(([q, r]) => `<h3>${e(q)}</h3><p>${e(r)}</p>`).join('')}</section>
${secoes}${g.contexto ? `<section class="inst-card inst-wide"><h2>Como ler a tabela ${e(g.de)}</h2><p>${e(g.contexto)}</p><p>Para comparar com outra instituição, use a mesma etapa da carreira e o mesmo tipo de valor no <a href="/comparar-carreiras.html?inst=${g.id}">comparador de carreiras</a>. O <a href="/artigos/como-comparar-remuneracao.html">guia de leitura das tabelas</a> explica a diferença entre subsídio, soldo, vencimento e remuneração.</p></section>` : ''}
${secaoConcurso(g, concurso, revisadoEm)}
${secaoServico({ tema: militar(g) ? 'militar' : 'civil', titulo: 'Já está na carreira? Itens para o serviço', texto: 'Confira o padrão de uniforme e equipamento da sua unidade antes de comprar.' })}
<section class="inst-card inst-wide" id="fontes"><h2>Fontes oficiais e correções</h2><ul>${fontes.map(([nome, url]) => `<li><a href="${e(url)}" target="_blank" rel="noopener noreferrer">${e(nome)} ↗</a></li>`).join('')}</ul><p>${e(d.revisao_dados.nota)}</p><p>Encontrou diferença? Envie o cargo, o trecho e o documento oficial pelo <a href="/contato.html">canal de correções</a>. Veja também <a href="/metodologia.html">como os dados são conferidos</a>. O portal é independente e não representa a instituição.</p></section>
<section class="inst-card inst-wide guia-relacionados"><h2>Compare com outras carreiras</h2><ul>${relacionados({ ...g, uf: i.uf }, todos).map(r => `<li><a href="${r.arquivo}">Salários ${e(r.titulo)}</a></li>`).join('')}</ul><p><a href="${ARQUIVO_SOLDADOS}">Salário de soldado da PM em cada estado</a> · <a href="/artigos/">Todos os guias de salário</a></p></section></div>
<p class="inst-note">Por Universo Segurança Pública. Publicado em <time datetime="${g.publicado}">${data(g.publicado)}</time> e atualizado em <time datetime="${atualizado}">${data(atualizado)}</time>.</p>`;
}
/* Estados com etapa legal já prevista, mas ainda não conferida em tabela oficial. */
const AVISOS_SOLDADO = { pmes: 'Há etapa prevista para dezembro de 2026, ainda não conferida.', pmms: 'O menor e o maior valor incluem os quadros com e sem acordo.' };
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
