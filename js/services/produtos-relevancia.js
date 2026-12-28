/* Decide quais produtos do catálogo combinam com a página e como apresentá-los.
   Regras: primeiro o que é da instituição consultada, depois estudo, depois treino.
   O catálogo do painel continua mandando: texto, imagem, link, destaque e pausa vêm dele. */
(function (root) {
  'use strict';
  const FEDERAIS = new Set(['pf', 'prf']);
  const UFS = new Set('ac al am ap ba ce df es go ma mg ms mt pa pb pe pi pr rj rn ro rr rs sc se sp to'.split(' '));
  const REGRAS = [
    ['prf', 'br', ['policia rodoviaria federal', 'prf']],
    ['pf', 'br', ['policia federal', 'pf']],
    ['pmesp', 'sp', ['pmesp', 'pm sp', 'policia militar sp', 'policia militar de sao paulo', 'padrao policia militar sp']],
    ['pcsp', 'sp', ['pcsp', 'policia civil de sao paulo']],
    ['pmto', 'to', ['pmto', 'policia militar de tocantins', 'policia militar do tocantins', 'tocantins']],
    ['pmerj', 'rj', ['pmerj', 'pm rj', 'pmrj', 'policia militar do rio de janeiro', 'policia militar do estado do rio de janeiro']],
    ['bmrj', 'rj', ['cbmerj', 'cbm rj', 'bombeiro rj', 'corpo de bombeiros militar do rio de janeiro', 'corpo de bombeiros militar do estado do rio de janeiro']],
    ['pcal', 'al', ['pcal', 'pc al', 'policia civil de alagoas']],
    ['pcmg', 'mg', ['pcmg', 'pc mg', 'policia civil de minas gerais']],
    ['ppdf', 'df', ['ppdf', 'policia penal do distrito federal', 'policia penal df']],
    ['pcdf', 'df', ['pcdf', 'pc df', 'policia civil do distrito federal']]
  ];
  const ROTULOS = { curso: 'Curso online', apostila: 'Apostila', livro: 'Material digital', treino: 'Treino para o TAF', equipamento: 'Equipamento' };
  /* Nomes de vitrine para títulos longos da loja. Só valem enquanto o título do painel for exatamente este. */
  const NOMES = {
    'Mochila Militar Tática Impermeável 50 L Grande Reforçada c/ 2 Bandeiras Brasil/EUA': 'Mochila tática impermeável de 50 litros',
    'Mochila Coban Tática Militar Reforçada 24 L': 'Mochila tática Coban de 24 litros',
    'BOTA ACERO COURO COLT PADRÃO POLICIA MILITAR SP': 'Bota Acero Colt em couro, padrão PM-SP',
    'Power Rack Funcional com paralelas': 'Estação de barra fixa e paralelas',
    "Colete à Prova d'Água Unissex para Peito - Bolsa para Corrida Esportiva ao Ar Livre (Preto)": 'Colete de corrida com bolso',
    "Calças De Carga De Alta Qualidade Novos Homens Táticas À Prova D'água Do Exército Usuários Fora De Esportes Long Hiking": 'Calça cargo tática masculina',
    'Boné De Beisebol Masculino Camuflado Com Caveira, Chapéu Tático Para Pesca E Caminhada Ao Ar Livre O Verão': 'Boné camuflado com caveira',
    'Lanterna Led Militar 3 Em 1 T9 Tática Potente Forte Longo Alcance USB Recarregável Pesca Camping': 'Lanterna tática LED T9 recarregável',
    'Presilha Cinto Tático Preto Nylon Belt Keeper Coldre PM Polícia Militar Segurança': 'Presilhas de nylon para cinto tático',
    'Cinto Modular Tático Modular Militar Coyote Original Unistar': 'Cinto modular tático Unistar coyote',
    'Bota Coturno Acero Militar Tático Zíper Moto Resistente Couro': 'Coturno Acero em couro com zíper',
    'Tênis Masculino e Feminino Militar Tático Acero Botas Ripstop Ponto .40': 'Tênis tático Acero Ponto .40',
    'Organizador de Armário Porta Objetos Organizador Militar': 'Organizador de armário militar',
    'Cantil + Porta Cantil Original – Resistência 950 ML': 'Cantil de 950 ml com porta-cantil',
    'Relógio Masculino Digital Esportivo Cronômetro Militar – Esportivo, LED e Super Resistente!': 'Relógio digital esportivo com cronômetro',
    'PRF 1.001 Questões Comentadas - AlfaCon - Concursos Carreiras Policiais': 'PRF: 1.001 questões comentadas (AlfaCon)',
    'Apostila Polícia Federal (PF) - Delegado de Polícia Federal': 'Apostila PF para Delegado',
    'Apostila impressa concurso da Polícia Federal PF 2025 - Agente Administrativo da Polícia Federal': 'Apostila PF para Agente Administrativo',
    'Boonie Chapéu Balaclava Terno Dobrável Macio Proteção Solar': 'Chapéu boonie com proteção solar',
    'Bermuda Elásticas Multi-Táticas Rip Stop Impermeável': 'Bermuda tática rip stop',
    'Calção De Bolso Masculinos Elásticas Multi-Táticas': 'Calção tático com bolsos',
    'Calça Tática 6 Bolsos Feminina Militar Leve Fina C Elástico': 'Calça tática feminina com 6 bolsos',
    'Kit Torniquete Tático Militar Primeiros Socorros + Tesoura Aph Ponta Romba Socorrista': 'Kit torniquete e tesoura APH',
    'Sapato Scarpin Social Feminino Estilo Sapato Militar Feminino Ideal p/ Escritório ou Escola Militar': 'Sapato social feminino estilo militar',
    'Patch Bandeira Emborrachada 3d Patch C/ Velcro Militar Tático Brasil Caveira Estados Unidos USA Para Mochila Tática': 'Patch emborrachado 3D com velcro',
    'Palmilha Gel Conforto Laranja Macia Altura Anatômica Acero': 'Palmilha em gel Acero',
    'Bota Motociclista Acero Cano Alto Couro Proteção Marcha Bico': 'Bota Acero para motociclista, cano alto',
    'Bota Militar Acero Apache 100% Impermeável Couro Leve': 'Bota militar Acero Apache em couro',
    'BOTA COTURNO MILITAR ACERO RIPSTOP MID CORES LEVE CONFORTÁVEL': 'Coturno Acero Mid em ripstop',
    'Bota Coturno Militar Acero One Mid Resistente Extra Leve Confortável Cano Baixo': 'Coturno Acero One Mid, cano baixo',
    'Bota Tática Impermeável Acero Pro MAX Couro Legítimo DRYSHIELD Waterproof Solado 320°C': 'Bota tática Acero Pro MAX em couro',
    'HUAWEI WATCH FIT 5 | Smartwatch Relogio | AMOLED de 182" Design Leve | Mini Treino | 64 GB | GPS': 'Smartwatch Huawei Watch Fit 5 com GPS',
    'Cartões Inteligentes p/ Concurso da PF (Escrivão) - Pós-Edital': 'Cartões de revisão PF para Escrivão',
    'Cartões Inteligentes p/ Concurso da PF (Agente) - Pós-Edital': 'Cartões de revisão PF para Agente',
    'PF (Polícia Federal) - Papiloscopista': 'Curso PF para Papiloscopista',
    'Combo PRF - Polícia Rodoviária Federal': 'Combo de cursos para a PRF',
    'Cartões Inteligentes p/ Concurso da PRF (Policial Rodoviário Federal) - Pós-Edital': 'Cartões de revisão para a PRF',
    'PM RJ (Polícia Militar do Rio de Janeiro) - Soldado': 'Curso PMERJ para Soldado',
    'CBM RJ (Corpo de Bombeiros Militar do Rio de Janeiro) - Soldado': 'Curso CBMERJ para Soldado',
    'PC AL (Polícia Civil de Alagoas) - Agente/Escrivão': 'Curso PCAL para Agente e Escrivão',
    'PC MG (Polícia Civil de Minas Gerais) - Investigador': 'Curso PCMG para Investigador',
    'Preparatório Completo POLÍCIA PENAL do Distrito Federal PPDF - Instituto Óliver': 'Curso completo PPDF (Instituto Óliver)',
    'PC DF (Polícia Civil do Distrito Federal) - Analista de Apoio às Atividades Policiais - Agente Administrativo': 'Curso PCDF para Agente Administrativo',
    'PC DF (Polícia Civil do Distrito Federal) - Agente Policial de Custódia': 'Curso PCDF para Agente de Custódia',
    'MAPA PMTO: Método de Aprovação Policial Acelerado na Polícia Militar de Tocantins': 'Curso MAPA PMTO',
    'Curso Preparatório - SARGENTO PMESP': 'Curso para Sargento PMESP (concurso interno)',
    'PCSP - Curso de Informática - Edital Completo': 'Curso de Informática para a PCSP'
  };
  const normalizar = texto => String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[()[\]{}.,;:|/\\_+\-–—]+/g, ' ').replace(/\s+/g, ' ').trim();
  const lista = valor => (Array.isArray(valor) ? valor : String(valor || '').split(',')).map(v => String(v || '').trim().toLowerCase()).filter(Boolean);
  function texto(produto) {
    return normalizar([produto?.titulo, produto?.descricao, ...(Array.isArray(produto?.meta) ? produto.meta : []),
      ...(Array.isArray(produto?.badges) ? produto.badges : []), produto?.imagem?.alt].filter(Boolean).join(' '));
  }
  const contem = (base, termo) => /^[a-z]{2,6}$/.test(termo) ? new RegExp(`(^|\\s)${termo}(\\s|$)`).test(base) : base.includes(termo);
  function uf(inst) {
    const valor = String(inst || '').toLowerCase().trim();
    if (FEDERAIS.has(valor)) return 'br';
    // PMERJ, PMESP e CBMERJ terminam na sigla do estado; o mesmo vale para as demais.
    return UFS.has(valor.slice(-2)) ? valor.slice(-2) : '';
  }
  function classificar(produto) {
    const filtro = produto?.filtro || produto?.filter;
    if (filtro) {
      const instituicoes = lista(filtro.instituicoes || filtro.insts || filtro.inst), ufs = lista(filtro.ufs || filtro.uf);
      const geral = filtro.geral === true || filtro.escopo === 'geral' || filtro.scope === 'general';
      return { geral: geral || (!instituicoes.length && !ufs.length), instituicoes, ufs };
    }
    const base = texto(produto), regras = REGRAS.filter(regra => regra[2].some(termo => contem(base, termo)));
    return { geral: !regras.length, instituicoes: regras.map(r => r[0]), ufs: [...new Set(regras.map(r => r[1]))] };
  }
  function tipo(produto, categoria = '') {
    const base = texto(produto);
    if (/^cursos/.test(categoria)) return /material digital/.test(base) ? 'livro' : 'curso';
    if (/^livros/.test(categoria)) return 'livro';
    if (/apostila|questoes comentadas/.test(base)) return 'apostila';
    if (/barra fixa|paralelas|\btaf\b/.test(base)) return 'treino';
    return 'equipamento';
  }
  function loja(href) {
    try { const host = new URL(href).hostname; return /shopee|shope\.ee/.test(host) ? 'Shopee' : /hotmart/.test(host) ? 'Hotmart' : 'loja parceira'; } catch { return 'loja parceira'; }
  }
  function apresentar(produto, categoria) {
    const grupo = tipo(produto, categoria), nomeLoja = loja(produto.href);
    const cta = produto.cta && !/^(ver na loja|conhecer o produto)/i.test(produto.cta) ? produto.cta
      : nomeLoja === 'Hotmart' ? 'Ver conteúdo e preço' : nomeLoja === 'Shopee' ? 'Ver preço na Shopee' : 'Ver preço na loja';
    return { tipo: grupo, rotulo: ROTULOS[grupo], loja: nomeLoja, titulo: NOMES[produto.titulo] || produto.titulo || 'Produto', cta };
  }
  /* Quanto maior, mais perto do topo. Produto de outra instituição não é oferecido fora dela. */
  function pontuar(produto, categoria, inst = '') {
    const c = classificar(produto), grupo = tipo(produto, categoria), base = texto(produto);
    let pontos = { curso: 50, apostila: 44, livro: /concurs/.test(base) ? 43 : /estud|memor|procrastin/.test(base) ? 40 : 24, treino: 36, equipamento: 10 }[grupo];
    if (produto.destaque) pontos += 15;
    if (/concursos? internos?/.test(base)) pontos -= 12;
    if (/administrativo/.test(base)) pontos -= 4;
    if (!inst) return c.geral ? pontos + 20 : pontos;
    if (c.instituicoes.includes(inst)) return pontos + 100;
    if (c.geral) return pontos + 20;
    return c.ufs.includes(uf(inst)) && uf(inst) !== 'br' && grupo !== 'equipamento' ? pontos : -1;
  }
  function ordenar(produtos, categoria, inst = '') {
    return produtos.map((produto, i) => ({ produto, i, pontos: pontuar(produto, categoria, inst) }))
      .sort((a, b) => b.pontos - a.pontos || a.i - b.i).map(item => item.produto);
  }
  /* Até `limite` itens variados: específicos da instituição, estudo geral e treino, sem repetir link. */
  function selecionar(catalogo, { inst = '', limite = 3, permitido = () => true } = {}) {
    const itens = Object.entries(catalogo || {}).filter(([, v]) => Array.isArray(v))
      .flatMap(([categoria, produtos]) => produtos.map(produto => ({ ...produto, categoria })))
      .filter(p => p.ativo !== false && p.titulo && p.imagem?.src && permitido(p.href))
      .map((p, i) => ({ p, i, pontos: pontuar(p, p.categoria, inst), grupo: tipo(p, p.categoria), c: classificar(p) }))
      .filter(item => item.pontos >= 0 && (inst || item.c.geral))
      .sort((a, b) => b.pontos - a.pontos || a.i - b.i);
    const escolhidos = [], vistos = new Set();
    const incluir = (filtro, maximo) => {
      for (const item of itens) {
        if (maximo <= 0 || escolhidos.length >= limite) return;
        if (vistos.has(item.p.href) || !filtro(item)) continue;
        vistos.add(item.p.href); escolhidos.push(item.p); maximo--;
      }
    };
    const doOrgao = item => Boolean(inst) && item.c.instituicoes.includes(inst) && item.grupo !== 'equipamento';
    const estudo = item => item.c.geral && ['curso', 'apostila', 'livro'].includes(item.grupo);
    incluir(doOrgao, 2);
    incluir(estudo, 1);
    incluir(item => item.c.geral && item.grupo === 'treino', 1);
    incluir(item => !item.c.geral && item.grupo !== 'equipamento', 1);
    incluir(estudo, limite);
    incluir(() => true, limite);
    return escolhidos;
  }
  root.UNISEGPUB_RELEVANCIA = Object.freeze({ normalizar, texto, uf, classificar, tipo, apresentar, pontuar, ordenar, selecionar });
})(typeof window === 'undefined' ? globalThis : window);
