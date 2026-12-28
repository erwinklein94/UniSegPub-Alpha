/* Cria a imagem de cada página para o WhatsApp, as redes e o Google Discover (1200 x 630).
   Uso: node scripts/gerar-imagens-compartilhar.mjs [nome da página, sem .html ...]
   Precisa do Playwright com Chromium. As imagens ficam em img/compartilhar e vão para o repositório,
   então este comando só é necessário para página nova ou título alterado. Depois dele, rode
   node scripts/build-editorial.mjs para as páginas passarem a usar a imagem própria.
   Sem valores de salário: eles mudam, e a imagem fica guardada nos aplicativos. */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { ARQUIVO_SOLDADOS, GUIAS, PERIODO } from './lib/guias-salariais.mjs';
import { ARQUIVO_ENXOVAL, ARQUIVO_PROVAS, ARQUIVO_TAF } from './lib/blocos.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const DESTINO = 'img/compartilhar/', LOGO = 'img/LOGO/logoleao.webp';
const PASTA = { pm: 'MILITAR', pc: 'CIVIL', pp: 'PENAL', bm: 'BOMBEIRO', pf: 'FEDERAL', pr: 'FEDERAL' };
const brasao = id => { const p = `img/${id === 'pf' || id === 'prf' ? 'FEDERAL' : PASTA[id.slice(0, 2)]}/${id}.webp`; return fs.existsSync(p) ? p : LOGO; };
const slug = arquivo => arquivo.replace(/\.html$/, '');
const concurso = (id, sigla) => ({ slug: `concurso-${id}`, etiqueta: 'Concurso', titulo: `Concurso ${sigla}`, texto: 'Situação, última prova e teste físico', imagem: brasao(id) });
const portal = (nome, etiqueta, titulo, texto) => ({ slug: nome, etiqueta, titulo, texto, imagem: LOGO });
const paginas = [
  ...GUIAS.map(g => ({ slug: slug(g.arquivo), etiqueta: 'Tabela salarial', titulo: `Salários ${g.titulo}`, periodo: PERIODO, texto: `Por ${g.eixo}, com a fonte oficial`, imagem: brasao(g.id) })),
  concurso('pcmg', 'PCMG'), concurso('pmmg', 'PMMG'), concurso('pmpr', 'PMPR'), concurso('pmerj', 'PMERJ'), concurso('pppe', 'Polícia Penal PE'), concurso('pcto', 'PCTO'),
  portal(slug(ARQUIVO_TAF), 'Teste físico', 'TAF da polícia', 'Barra, corrida e abdominal em cada concurso'),
  portal(slug(ARQUIVO_PROVAS), 'Prova', 'Quantas questões e nota mínima', 'As provas dos concursos policiais, lado a lado'),
  portal(slug(ARQUIVO_ENXOVAL), 'Curso de formação', 'Enxoval da PM', 'Lista item por item e como escolher o coturno'),
  portal(slug(ARQUIVO_SOLDADOS), 'Polícias militares', 'Salário de soldado por estado', `Os 26 estados e o DF em ${PERIODO}`),
  portal('portal', 'Universo Segurança Pública', 'Salários, concursos e carreiras', 'Polícias, bombeiros e polícia penal'),
  portal('remuneracao', 'Tabela salarial', 'Salários da segurança pública', 'Consulte por instituição e cargo'),
  portal('concursos', 'Concursos', 'Concursos policiais', 'Inscrições, provas e próximos passos'),
  portal('comparar-carreiras', 'Comparador', 'Compare duas carreiras', 'Salário e tipo de valor, lado a lado'),
  portal('produtos', 'Cursos e materiais', 'Prepare-se para o concurso policial', 'Cursos, apostilas e itens de treino')
];
const e = v => String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const embutir = p => `data:image/webp;base64,${fs.readFileSync(p).toString('base64')}`;
const corpo = p => `<!doctype html><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;background:linear-gradient(120deg,#0b1628 0%,#14294a 100%);color:#fff;font-family:Inter,"DejaVu Sans",Arial,sans-serif;display:grid;grid-template-columns:1fr 330px;gap:48px;align-items:center;padding:58px 64px 92px;position:relative;border-top:14px solid #d4b44d}
small{display:block;color:#e8c96b;font-size:30px;font-weight:700}
h1{font-size:104px;line-height:1.06;letter-spacing:-.035em;font-weight:800;margin:18px 0 0}
b{display:block;font-size:58px;letter-spacing:-.02em;color:#e8c96b;margin-top:12px}
p{font-size:35px;line-height:1.35;color:#d5deea;margin-top:22px}
figure{width:330px;height:330px;background:#000;border:3px solid #d4b44d;border-radius:34px;display:grid;place-items:center;overflow:hidden}
img{width:296px;height:296px;object-fit:contain}
footer{position:absolute;left:64px;right:64px;bottom:34px;display:flex;justify-content:space-between;font-size:27px;color:#aebbcd}
footer strong{color:#fff}
</style><main><small>${e(p.etiqueta)}</small><h1>${e(p.titulo)}</h1>${p.periodo ? `<b>${e(p.periodo)}</b>` : ''}<p>${e(p.texto)}</p></main>
<figure><img src="${embutir(p.imagem)}" alt=""></figure><footer><strong>universosegpub.com.br</strong><span>Portal independente</span></footer>`;
const pedidas = process.argv.slice(2), lista = pedidas.length ? paginas.filter(p => pedidas.includes(p.slug)) : paginas;
if (pedidas.length && lista.length !== pedidas.length) throw Error('Página desconhecida: ' + pedidas.filter(n => !lista.some(p => p.slug === n)).join(', '));
fs.mkdirSync(DESTINO, { recursive: true });
const navegador = await chromium.launch();
try {
  const aba = await navegador.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  for (const p of lista) {
    await aba.setContent(corpo(p)); await aba.evaluate(() => document.fonts.ready.then(() => Promise.all([...document.images].map(i => i.decode()))));
    // Título longo diminui até caber, sem encostar no rodapé nem passar da coluna.
    const coube = await aba.evaluate(() => {
      const [main, h1, rodape] = ['main', 'h1', 'footer'].map(s => document.querySelector(s));
      for (let t = 104; t >= 60; t -= 4) {
        h1.style.fontSize = t + 'px';
        if (rodape.getBoundingClientRect().top - main.getBoundingClientRect().bottom >= 24 && main.getBoundingClientRect().top >= 40 && h1.scrollWidth <= h1.clientWidth) return true;
      }
      return false;
    });
    if (!coube) throw Error(`${p.slug}: o texto não cabe na imagem.`);
    await aba.screenshot({ path: `${DESTINO}${p.slug}.jpg`, type: 'jpeg', quality: 84 });
  }
} finally { await navegador.close(); }
console.log(`Imagens de compartilhamento: ${lista.length} criadas em ${DESTINO}.`);
