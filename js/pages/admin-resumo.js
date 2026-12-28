/* Frases do painel: transformam os números em leitura simples. Nenhum acesso ao DOM.
   Com pouca visita, uma diferença pequena é acaso; os limites abaixo evitam alarme falso. */
import { compararPaginas, tituloPagina } from './admin-analytics.js?v=20261228painel1';

const n = valor => Number(valor || 0).toLocaleString('pt-BR');
const pct = valor => Number(valor || 0).toLocaleString('pt-BR', { maximumFractionDigits: valor < 10 ? 1 : 0 }) + '%';
const plural = (valor, um, varios) => `${n(valor)} ${valor === 1 ? um : varios}`;
const dataCurta = iso => iso.slice(8, 10) + '/' + iso.slice(5, 7);
const MINIMO_VISITAS = 10, MINIMO_DIFERENCA = 5;

export function movimento(atual, anterior) {
  if (atual < MINIMO_VISITAS || anterior < MINIMO_VISITAS) return null;
  const variacao = (atual - anterior) / anterior * 100;
  return { variacao, direcao: Math.abs(variacao) < 5 ? 'estável' : variacao > 0 ? 'subiu' : 'caiu' };
}

export const mudancaRelevante = p => Math.abs(p.diferenca) >= Math.max(MINIMO_DIFERENCA, p.anterior * .1);
export function destaquesPaginas(atual, anterior) {
  const lista = compararPaginas(atual, anterior), relevante = mudancaRelevante;
  const temBase = anterior.total >= MINIMO_VISITAS;
  return {
    subiram: temBase ? lista.filter(p => p.anterior > 0 && p.diferenca > 0 && relevante(p)).sort((a, b) => b.diferenca - a.diferenca) : [],
    cairam: temBase ? lista.filter(p => p.diferenca < 0 && relevante(p)).sort((a, b) => a.diferenca - b.diferenca) : [],
    novas: temBase ? lista.filter(p => p.anterior === 0 && p.total > 0).sort((a, b) => b.total - a.total) : []
  };
}

/* Cada frase traz o tom (bom, atencao ou neutro), um título curto e o texto. */
export function frasesDoPeriodo({ atual, anterior, cliques, periodo, hoje, nomeProduto = id => id }) {
  const frases = [], incluir = (tom, titulo, texto) => frases.push({ tom, titulo, texto });
  if (!atual.total) return [{ tom: 'neutro', titulo: 'Sem visitas no período', texto: 'Nenhuma visita registrada nestas datas. Escolha um período maior.' }];
  const soHoje = periodo.dias === 1 && periodo.fim === hoje;
  const antes = periodo.dias === 1 ? 'no dia anterior' : `nos ${periodo.dias} dias anteriores`;
  const rumo = movimento(atual.visitantes, anterior.visitantes);
  if (soHoje) incluir('neutro', 'O dia ainda não acabou', `Até agora foram ${plural(atual.visitantes, 'visita', 'visitas')}. Ontem, no dia inteiro, foram ${n(anterior.visitantes)}.`);
  else if (!rumo) incluir('neutro', 'Ainda é cedo para comparar', `Foram ${plural(atual.visitantes, 'visita', 'visitas')} agora e ${n(anterior.visitantes)} ${antes}. Com tão poucas visitas, a diferença pode ser acaso.`);
  else if (rumo.direcao === 'estável') incluir('neutro', 'As visitas ficaram estáveis', `Foram ${n(atual.visitantes)} agora e ${n(anterior.visitantes)} ${antes}.`);
  else incluir(rumo.direcao === 'subiu' ? 'bom' : 'atencao', `As visitas ${rumo.direcao === 'subiu' ? 'subiram' : 'caíram'} ${pct(Math.abs(rumo.variacao))}`, `Foram ${n(atual.visitantes)} agora e ${n(anterior.visitantes)} ${antes}.`);

  if (cliques) {
    const desde = cliques.parcial ? ` A contagem começou em ${dataCurta(cliques.de)}.` : '';
    if (cliques.total) {
      const lider = cliques.produtos[0];
      incluir('bom', `${plural(cliques.comClique, 'visita abriu', 'visitas abriram')} algum produto`, `Isso é ${pct(cliques.taxa * 100)} das ${n(cliques.visitas)} visitas. O mais aberto foi ${nomeProduto(lider.chave)} (${plural(lider.total, 'vez', 'vezes')}), principalmente em ${tituloPagina(lider.pagina)}.${desde}`);
    } else if (cliques.visitas) incluir(cliques.visitas >= 50 ? 'atencao' : 'neutro', 'Nenhum produto foi aberto', `Foram ${plural(cliques.visitas, 'visita', 'visitas')} sem clique em produto.${desde}`);
  }

  const lider = atual.paginas[0], origem = atual.origens[0];
  incluir('neutro', `${tituloPagina(lider.pagina)} é a página mais vista`, `Ela teve ${n(lider.total)} das ${n(atual.total)} páginas vistas (${pct(lider.total / atual.total * 100)}).`);
  if (!soHoje) {
    const { subiram, cairam, novas } = destaquesPaginas(atual, anterior);
    const citar = lista => lista.slice(0, 3).map(p => `${tituloPagina(p.pagina)} (${p.diferenca > 0 ? '+' : '−'}${n(Math.abs(p.diferenca))})`).join(', ');
    if (subiram.length) incluir('bom', 'Páginas que mais cresceram', citar(subiram) + '.');
    if (cairam.length) incluir('atencao', 'Páginas que mais perderam visitas', citar(cairam) + '.');
    if (novas.length) incluir('bom', `${plural(novas.length, 'página começou', 'páginas começaram')} a ser ${novas.length === 1 ? 'vista' : 'vistas'}`, `Não apareciam ${antes}: ${novas.slice(0, 3).map(p => tituloPagina(p.pagina)).join(', ')}${novas.length > 3 ? ` e mais ${novas.length - 3}` : ''}.`);
  }
  if (cliques?.total) {
    const comClique = new Set(cliques.paginas.map(p => p.chave));
    const paradas = cliques.parcial ? [] : atual.paginas.filter(p => p.visitantes >= 30 && !comClique.has(p.pagina)).slice(0, 2);
    if (paradas.length) incluir('atencao', 'Muita visita e nenhum clique em produto', paradas.map(p => `${tituloPagina(p.pagina)} (${n(p.visitantes)} visitas)`).join(' e ') + '.');
  }
  if (origem && atual.visitantes) incluir('neutro', `${origem.origem} trouxe ${pct(origem.sessoes / atual.visitantes * 100)} das visitas`, `${n(origem.sessoes)} de ${n(atual.visitantes)}.`);
  return frases;
}

/* A mesma regra do site: depois de 14 dias sem conferência, os cartões mostram "Atualização a conferir". */
export function situacaoConcursos({ itens = [], revisadoEm = '' } = {}, agora = new Date()) {
  const dias = Math.floor((agora.getTime() - Date.parse(revisadoEm + 'T00:00:00-03:00')) / 86400000);
  const proximos = itens.filter(item => item.situacao === 'inscricoes').flatMap(item => {
    const inicio = Date.parse(item.inicio), fim = Date.parse(item.fim), nome = item.instituicao, pagina = item.pagina ? 'artigos/' + item.pagina : 'concursos.html';
    if (inicio > agora) return [{ nome, pagina, instante: inicio, texto: 'Inscrições abrem' }];
    return fim > agora ? [{ nome, pagina, instante: fim, texto: 'Inscrições terminam' }] : [];
  }).map(p => ({ ...p, faltam: Math.ceil((p.instante - agora) / 86400000) })).sort((a, b) => a.instante - b.instante);
  return { revisadoEm, dias, atrasada: !(dias <= 14), total: itens.length, proximos };
}
