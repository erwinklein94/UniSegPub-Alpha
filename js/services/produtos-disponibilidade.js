/* O que sai e o que entra na loja sem passar pelo painel do administrador.
   - fora: links que pararam de vender ou não existem mais. Somem de todas as páginas, mesmo de cópias
     antigas do catálogo no banco ou no cache.
   - notas: [média, avaliações] na Hotmart, pelo código do link.
   - incluidos: cursos com texto próprio. Somam-se ao catálogo do painel; se o link também está lá, o nome e a
     pausa seguem o painel. Curso feito para uma prova sai sozinho depois do dia dela (`ate`), nos dois casos.
   Entre as marcas <dados> só escrevem os scripts de docs/REVISAO-PRODUTOS.md: não edite à mão. */
(function () {
  'use strict';
  const DADOS = /*<dados>*/{
  "fora": [
    "https://s.shopee.com.br/901i8h9IK5",
    "https://s.shopee.com.br/2qR7lnxjWo",
    "https://s.shopee.com.br/9pasKuSzle",
    "https://s.shopee.com.br/9KebjbAPje",
    "https://s.shopee.com.br/9Uy1w73uSI",
    "https://s.shopee.com.br/qg3cYrOLn",
    "https://s.shopee.com.br/9pasLS6Sfs",
    "https://go.hotmart.com/Y105563100L",
    "https://go.hotmart.com/E105806080J",
    "https://go.hotmart.com/D105805984A",
    "https://go.hotmart.com/A105560326I",
    "https://go.hotmart.com/E105806281W",
    "https://go.hotmart.com/A105672755T",
    "https://go.hotmart.com/R105806688Q",
    "https://go.hotmart.com/F105805837A",
    "https://go.hotmart.com/J105560541A",
    "https://go.hotmart.com/K105562484Y",
    "https://go.hotmart.com/W105806928K",
    "https://go.hotmart.com/M105563187S"
  ],
  "notas": {
    "q108086691j": [
      5,
      16
    ]
  },
  "incluidos": []
}/*</dados>*/;

  /* Endereço sem o que vem depois do "?": o mesmo link com ou sem código de campanha. */
  function chave(href) {
    try {
      const url = new URL(String(href || ''));
      if (!/^https?:$/.test(url.protocol) || /SEU_LINK_AFILIADO_AQUI/i.test(url.pathname)) return null;
      return url.origin + url.pathname.replace(/\/+$/, '');
    } catch (_) { return null; }
  }
  const codigo = href => (chave(href) || '').split('/').pop().toLowerCase();
  const fora = new Set(DADOS.fora), hoje = new Date().toISOString().slice(0, 10);
  const incluidos = DADOS.incluidos.filter(p => !p.ate || hoje <= p.ate);
  const fichas = new Map(incluidos.map(p => [codigo(p.href), p.ficha])), referencias = new Map(DADOS.incluidos.map(p => [codigo(p.href), p.referencia]));
  const vencidos = new Set(DADOS.incluidos.filter(p => !incluidos.includes(p)).map(p => chave(p.href)));

  const vencido = href => vencidos.has(chave(href));
  function permitido(href) {
    const endereco = chave(href);
    return Boolean(endereco) && !fora.has(endereco) && !vencidos.has(endereco);
  }
  /* Devolve uma cópia do catálogo com os incluídos no fim de cada categoria. */
  function completar(catalogo) {
    if (!catalogo || typeof catalogo !== 'object') return catalogo;
    const noPainel = new Set(Object.values(catalogo).filter(Array.isArray).flat().map(p => chave(p?.href)));
    const completo = { ...catalogo };
    for (const { categoria, ficha, ate, referencia, ...produto } of incluidos) {
      if (!noPainel.has(chave(produto.href))) completo[categoria] = [...(completo[categoria] || []), { ...produto, incluido: true }];
    }
    return completo;
  }

  window.UNISEGPUB_LINKS_PRODUTOS = Object.freeze({ permitido, vencido, completar, referencia: href => referencias.get(codigo(href)) || null,
    ficha: codigoDoLink => fichas.get(codigoDoLink) || null, nota: codigoDoLink => DADOS.notas[codigoDoLink] || null });
})();
