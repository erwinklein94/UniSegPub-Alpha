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
    "j109245542f": [
      4.2,
      6
    ],
    "o109245566j": [
      4.6,
      126
    ],
    "q108086691j": [
      5,
      16
    ],
    "s109245487p": [
      4.6,
      122
    ]
  },
  "incluidos": [
    {
      "categoria": "cursosGerais",
      "referencia": "B10824889G",
      "titulo": "Curso completo PPMG (Instituto Óliver)",
      "descricao": "Preparatório para Policial Penal de Minas Gerais, da prova objetiva ao teste físico.",
      "href": "https://go.hotmart.com/O109245566J?dp=1",
      "imagem": {
        "src": "img/HOTMART/curso-completo-ppmg-instituto-oliver.webp",
        "alt": "Curso completo PPMG (Instituto Óliver)"
      },
      "ficha": {
        "motivo": "Para Policial Penal de Minas, com Português, redação, Raciocínio Lógico, Informática, Direito, Direitos Humanos e Legislação Especial.",
        "fatos": [
          "166 aulas das matérias, com apostilas em PDF",
          "Simulados, últimas provas e aulas sobre o TAF",
          "Promete atualização depois do edital",
          "1 ano de acesso, certificado e 7 dias de garantia"
        ],
        "cuidado": "O último edital é de 2025 e o acesso dura 1 ano: confirme se combina com a data do próximo concurso."
      }
    },
    {
      "categoria": "cursosGerais",
      "referencia": "L39257253W",
      "titulo": "Curso completo PMERJ (Instituto Óliver)",
      "descricao": "Preparatório para Soldado da PMERJ, da prova objetiva ao teste físico.",
      "href": "https://go.hotmart.com/J109245542F?dp=1",
      "imagem": {
        "src": "img/HOTMART/curso-completo-pmerj-instituto-oliver.webp",
        "alt": "Curso completo PMERJ (Instituto Óliver)"
      },
      "ficha": {
        "motivo": "Para Soldado da PMERJ, com todas as matérias da última prova, redação e a legislação da corporação.",
        "fatos": [
          "181 aulas em vídeo, com apostilas em PDF",
          "10 aulas de redação e simulados por matéria",
          "Promete atualização depois do edital",
          "1 ano de acesso, certificado e 7 dias de garantia"
        ],
        "cuidado": "É para Soldado. Não serve para o concurso de oficial (CFO), que cobra só matérias de Direito."
      }
    },
    {
      "categoria": "cursosGerais",
      "referencia": "H104234291A",
      "destaque": true,
      "titulo": "Curso PCMG para Investigador 2027 (Victor Martins)",
      "descricao": "Preparatório para Investigador da PCMG, com aulas ao vivo e gravadas.",
      "href": "https://go.hotmart.com/I109245580U?dp=1",
      "imagem": {
        "src": "img/HOTMART/curso-pcmg-para-investigador-2027-victor-martins.webp",
        "alt": "Curso PCMG para Investigador 2027 (Victor Martins)"
      },
      "ficha": {
        "motivo": "Lista as 12 matérias da última prova de Investigador, com Raciocínio Lógico e legislação extravagante.",
        "fatos": [
          "Aulas ao vivo e gravadas, com PDFs",
          "Simulados e aplicativo com questões comentadas",
          "Promete atualização depois do edital, sem custo extra",
          "Acesso até a data da prova e 7 dias de garantia"
        ],
        "cuidado": "Ainda tem poucas avaliações na Hotmart. O novo edital pode mudar as matérias."
      }
    },
    {
      "categoria": "cursosGerais",
      "referencia": "N52138468G",
      "titulo": "Curso completo PMPR (Instituto Óliver)",
      "descricao": "Preparatório para Soldado da PMPR, da prova objetiva ao teste físico.",
      "href": "https://go.hotmart.com/C109245517Y?dp=1",
      "imagem": {
        "src": "img/HOTMART/curso-completo-pmpr-instituto-oliver.webp",
        "alt": "Curso completo PMPR (Instituto Óliver)"
      },
      "ficha": {
        "motivo": "Cobre as matérias gerais e as específicas da última prova, com História e Geografia do Paraná e as normas da PMPR.",
        "fatos": [
          "160 aulas em vídeo, com apostilas em PDF",
          "Simulados por matéria e aulas sobre o TAF",
          "Promete atualização depois do edital",
          "1 ano de acesso, certificado e 7 dias de garantia"
        ],
        "cuidado": "Não vimos aulas de redação, que vale nota no concurso. Ainda não tem avaliações na Hotmart."
      }
    },
    {
      "categoria": "cursosGerais",
      "referencia": "L9628302E",
      "titulo": "Curso completo PMMG (Instituto Óliver)",
      "descricao": "Preparatório para Soldado da PMMG, da prova objetiva ao teste físico.",
      "href": "https://go.hotmart.com/S109245487P?dp=1",
      "imagem": {
        "src": "img/HOTMART/curso-completo-pmmg-instituto-oliver.webp",
        "alt": "Curso completo PMMG (Instituto Óliver)"
      },
      "ficha": {
        "motivo": "Para Soldado da PMMG, com as cinco matérias da última prova: Português, Direitos Humanos, Raciocínio Lógico, Literatura e Inglês.",
        "fatos": [
          "109 aulas em vídeo, com apostilas em PDF",
          "Simulados, últimas provas e aulas sobre o TAF",
          "Promete atualização depois do edital",
          "1 ano de acesso, certificado e 7 dias de garantia"
        ],
        "cuidado": "Direitos Humanos valeu 10 das 50 questões e tem só 2 aulas próprias. Os livros de Literatura podem mudar no novo edital."
      }
    }
  ]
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
