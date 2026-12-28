/* Gráficos do painel em SVG, sem dependências. A largura do desenho é a do cartão: letra legível no celular.
   Todo valor também está na tabela logo abaixo; o balão só adianta a leitura. */
import { escapar } from './admin-analytics.js?v=20261228painel1';

const fmt = n => Number(n || 0).toLocaleString('pt-BR');
const vazio = (alvo, texto) => { alvo.innerHTML = `<p class="sem-dados">${escapar(texto)}</p>`; };
const medidas = (alvo, altura) => ({ largura: Math.max(280, Math.round(alvo.clientWidth || 600)), altura });

/* Topo da escala em número redondo e no máximo quatro linhas de apoio. */
export function escala(maximo) {
  const passo = [1, 2, 5].flatMap(b => [0, 1, 2, 3, 4, 5, 6].map(e => b * 10 ** e)).sort((a, b) => a - b).find(p => maximo / p <= 4) || maximo / 4;
  const teto = Math.max(passo, Math.ceil(maximo / passo) * passo);
  return { teto, marcas: Array.from({ length: Math.round(teto / passo) + 1 }, (_, i) => i * passo) };
}
function grade(marcas, y, x1, x2) {
  return marcas.map(v => `<line x1="${x1}" x2="${x2}" y1="${y(v)}" y2="${y(v)}" stroke="var(--grade)"/><text x="${x1 - 8}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text>`).join('');
}
function balao(alvo) {
  const dica = document.createElement('div');
  dica.className = 'dica'; dica.hidden = true;
  alvo.append(dica);
  return {
    mostrar(linhas, x) {
      dica.replaceChildren(...linhas.map(([classe, texto]) => { const p = document.createElement('span'); p.className = classe; p.textContent = texto; return p; }));
      dica.hidden = false;
      dica.style.left = Math.max(0, Math.min(x - dica.offsetWidth / 2, alvo.clientWidth - dica.offsetWidth)) + 'px';
    },
    esconder() { dica.hidden = true; }
  };
}

/* Um destaque (período escolhido) e um apoio em cinza (período anterior). Setas do teclado percorrem os dias. */
export function graficoLinhas(seletor, pontos, { rotulo, vazio: aviso, parcial = false }) {
  const alvo = document.querySelector(seletor), numeros = pontos.flatMap(p => [p.valor, p.anterior]).filter(v => v !== null);
  if (!pontos.some(p => p.valor)) return vazio(alvo, aviso);
  if (pontos.length === 1) { alvo.innerHTML = `<p class="sem-dados"><strong>${fmt(pontos[0].valor)}</strong> ${escapar(rotulo)} em ${escapar(pontos[0].nome)}.</p>`; return; }
  const { largura, altura } = medidas(alvo, 240), { teto, marcas } = escala(Math.max(...numeros));
  const esquerda = 16 + fmt(teto).length * 7.5, direita = largura - 12, topo = 14, base = altura - 30;
  const x = i => esquerda + (direita - esquerda) * i / (pontos.length - 1), y = v => base - (base - topo) * v / teto;
  const trecho = campo => pontos.map((p, i) => p[campo] === null ? null : `${x(i).toFixed(1)},${y(p[campo]).toFixed(1)}`).filter(Boolean);
  const atual = trecho('valor'), anterior = trecho('anterior'), primeiro = pontos.findIndex(p => p.valor !== null);
  const salto = Math.ceil(pontos.length / Math.max(2, Math.floor((direita - esquerda) / 64)));
  const datas = pontos.map((p, i) => (pontos.length - 1 - i) % salto ? '' : `<text x="${x(i)}" y="${altura - 8}" text-anchor="${i === pontos.length - 1 ? 'end' : i ? 'middle' : 'start'}">${escapar(p.rotulo)}</text>`).join('');
  const soma = pontos.reduce((s, p) => s + (p.valor || 0), 0);
  alvo.innerHTML = `<svg viewBox="0 0 ${largura} ${altura}" tabindex="0" role="img" aria-label="${escapar(`${fmt(soma)} ${rotulo} de ${pontos[0].nome} a ${pontos.at(-1).nome}. Use as setas para ver cada dia.`)}">`
    + grade(marcas, y, esquerda, direita) + datas
    + `<line class="mira" y1="${topo}" y2="${base}" stroke="var(--tinta-3)" visibility="hidden"/>`
    + (anterior.length > 1 ? `<polyline points="${anterior.join(' ')}" fill="none" stroke="var(--grafico-antes)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>` : '')
    + (atual.length > 1 ? `<polygon points="${x(primeiro)},${base} ${atual.join(' ')} ${x(pontos.length - 1)},${base}" fill="var(--grafico-1)" fill-opacity=".1"/><polyline points="${(parcial ? atual.slice(0, -1) : atual).join(' ')}" fill="none" stroke="var(--grafico-1)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>${parcial ? `<polyline points="${atual.slice(-2).join(' ')}" fill="none" stroke="var(--grafico-1)" stroke-width="2.5" stroke-dasharray="2 5" stroke-linecap="round"/>` : ''}` : '')
    + `<circle class="marca-ponto" r="5" cx="${x(pontos.length - 1)}" cy="${y(pontos.at(-1).valor || 0)}" fill="var(--grafico-1)" stroke="var(--superficie)" stroke-width="2"/></svg>`;
  const svg = alvo.firstElementChild, mira = svg.querySelector('.mira'), marca = svg.querySelector('.marca-ponto'), dica = balao(alvo);
  let foco = pontos.length - 1;
  const apontar = i => {
    foco = Math.max(0, Math.min(pontos.length - 1, i));
    const p = pontos[foco];
    mira.setAttribute('x1', x(foco)); mira.setAttribute('x2', x(foco)); mira.setAttribute('visibility', 'visible');
    marca.setAttribute('cx', x(foco)); marca.setAttribute('cy', y(p.valor || 0));
    dica.mostrar([['dica-titulo', p.nome + (parcial && foco === pontos.length - 1 ? ' (até agora)' : '')], ['dica-atual', p.valor === null ? 'Sem contagem' : `${fmt(p.valor)} ${rotulo}`], ...(p.anterior === null ? [] : [['dica-anterior', `${fmt(p.anterior)} em ${p.nomeAnterior}`]])], x(foco) / largura * alvo.clientWidth);
  };
  const sair = () => { mira.setAttribute('visibility', 'hidden'); dica.esconder(); };
  const seguir = e => { const caixa = svg.getBoundingClientRect(); apontar(Math.round(((e.clientX - caixa.left) / caixa.width * largura - esquerda) / (direita - esquerda) * (pontos.length - 1))); };
  svg.addEventListener('pointermove', seguir); svg.addEventListener('pointerdown', seguir);
  svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') sair(); });
  svg.addEventListener('focus', () => { if (svg.matches(':focus-visible')) apontar(foco); }); svg.addEventListener('blur', sair);
  svg.addEventListener('keydown', e => {
    const passo = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (passo) { e.preventDefault(); apontar(foco + passo); } else if (e.key === 'Escape') sair();
  });
}

/* Colunas de uma série só: a maior em destaque, as outras mais claras. */
export function graficoColunas(seletor, itens, titulo) {
  const alvo = document.querySelector(seletor), maximo = Math.max(...itens.map(i => i.valor));
  if (!maximo) return vazio(alvo, 'Nenhum registro no período.');
  const { largura, altura } = medidas(alvo, 200), { teto, marcas } = escala(maximo);
  const esquerda = 16 + fmt(teto).length * 7.5, topo = 14, base = altura - 28, passo = (largura - esquerda - 4) / itens.length;
  const barra = Math.min(24, passo - 2), y = v => base - (base - topo) * v / teto, lider = itens.findIndex(i => i.valor === maximo);
  const coluna = (x, v) => { const h = base - y(v), r = Math.min(4, h, barra / 2); return h <= 0 ? '' : `M${x},${base}v${-(h - r)}q0,${-r} ${r},${-r}h${barra - 2 * r}q${r},0 ${r},${r}v${h - r}z`; };
  alvo.innerHTML = `<svg viewBox="0 0 ${largura} ${altura}" role="group" aria-label="${escapar(titulo)}">` + grade(marcas, y, esquerda, largura - 4)
    + itens.map((item, i) => {
      const inicio = esquerda + i * passo;
      return `<g class="coluna" tabindex="0" role="img" aria-label="${escapar(item.texto)}" data-i="${i}"><rect x="${inicio}" y="0" width="${passo}" height="${base}" fill="transparent"/><path d="${coluna(inicio + (passo - barra) / 2, item.valor)}" fill="${i === lider ? 'var(--grafico-1)' : 'var(--grafico-apoio)'}"/>${item.mostrar ? `<text x="${inicio + passo / 2}" y="${altura - 8}" text-anchor="middle">${escapar(item.rotulo)}</text>` : ''}</g>`;
    }).join('') + '</svg>';
  const dica = balao(alvo);
  alvo.querySelectorAll('.coluna').forEach(g => {
    const mostrar = () => { const i = Number(g.dataset.i); dica.mostrar([['dica-atual', itens[i].texto]], (esquerda + (i + .5) * passo) / largura * alvo.clientWidth); };
    g.addEventListener('pointerenter', mostrar); g.addEventListener('pointerdown', mostrar); g.addEventListener('focus', mostrar);
    g.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') dica.esconder(); }); g.addEventListener('blur', () => dica.esconder());
  });
}

/* Barras horizontais em ordem: nome, valor e um detalhe opcional. */
export function barras(seletor, itens, aviso) {
  const alvo = document.querySelector(seletor), maximo = Math.max(1, ...itens.map(i => i.valor));
  if (!itens.length) { if (aviso) vazio(alvo, aviso); else alvo.replaceChildren(); return; }
  alvo.innerHTML = itens.map(i => `<div class="barra"><div class="linha-barra"><span>${escapar(i.nome)}</span><strong>${fmt(i.valor)}</strong></div><div class="trilho"><i style="width:${(i.valor / maximo * 100).toFixed(1)}%"></i></div>${i.detalhe ? `<small>${escapar(i.detalhe)}</small>` : ''}</div>`).join('');
}
