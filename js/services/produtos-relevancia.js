/* Decide quais produtos do catálogo combinam com a página e como apresentá-los.
   Regras: primeiro o que é da instituição consultada, depois estudo, depois treino.
   O catálogo do painel continua mandando: texto, imagem, link, destaque e pausa vêm dele.
   Um produto novo entra sozinho na página certa quando a sigla está no nome dele (ex.: "Curso PMMG"). */
(function (root) {
  'use strict';
  const FEDERAIS = new Set(['pf', 'prf']);
  const ESTADOS = { ac: 'acre', al: 'alagoas', am: 'amazonas', ap: 'amapa', ba: 'bahia', ce: 'ceara', df: 'distrito federal',
    es: 'espirito santo', go: 'goias', ma: 'maranhao', mg: 'minas gerais', ms: 'mato grosso do sul', mt: 'mato grosso(?! do sul)',
    pa: 'para', pb: 'paraiba', pe: 'pernambuco', pi: 'piaui', pr: 'parana', rj: 'rio de janeiro', rn: 'rio grande do norte',
    ro: 'rondonia', rr: 'roraima', rs: 'rio grande do sul', sc: 'santa catarina', se: 'sergipe', sp: 'sao paulo', to: 'tocantins' };
  const UFS = new Set(Object.keys(ESTADOS));
  const CORPOS = [['pm', 'pme?', 'policia militar'], ['pc', 'pce?', 'policia civil'], ['pp', 'ppe?', 'policia penal'],
    ['bm', 'c?bme?', '(?:corpo de )?bombeiros?(?: militar(?:es)?)?']];
  const IDS = { pmsp: 'pmesp', pmrj: 'pmerj', pcrj: 'pcerj' };
  const palavra = padrao => new RegExp(`(?:^|\\s)(?:${padrao})(?=\\s|$)`);
  /* [id, uf, padrão em qualquer texto, padrão que só vale no título]. "PM MG" e "Polícia Militar SP"
     ficam restritos ao título porque "se", "to" e "pa" também são palavras comuns. */
  const REGRAS = [
    ['prf', 'br', palavra('prf|policia rodoviaria federal'), null], ['pf', 'br', palavra('pf|policia federal'), null],
    ['pmrs', 'rs', palavra('brigada militar'), null],
    ...CORPOS.flatMap(([corpo, sigla, nome]) => Object.entries(ESTADOS).map(([uf, estado]) => [IDS[corpo + uf] || corpo + uf, uf,
      palavra(`${sigla}${uf}|${nome}(?: do estado)? d[aeo] ${estado}`), palavra(`${sigla} ${uf}|${nome} ${uf}`)]))
  ];
  const ROTULOS = { curso: 'Curso online', apostila: 'Apostila', livro: 'Material digital', treino: 'Treino para o TAF', corrida: 'Treino de corrida', equipamento: 'Equipamento' };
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
    'Cinto Premium com Fivela de Liga Metálica - Cinto Militar Largo em Nylon com Fivela Unissex de Engate Rápido Resistente': 'Cinto militar em nylon com fivela metálica',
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
    /* Capas quase iguais e siglas que só mudam uma letra: o nome começa pela corporação, para não parecer repetido. */
    'Curso completo PMMG (Instituto Óliver)': 'Curso Polícia Militar MG – PMMG (Instituto Óliver)',
    'Curso completo PPMG (Instituto Óliver)': 'Curso Polícia Penal MG – PPMG (Instituto Óliver)',
    'Curso completo PMERJ (Instituto Óliver)': 'Curso Polícia Militar RJ – PMERJ (Instituto Óliver)',
    'Curso completo PMPR (Instituto Óliver)': 'Curso Polícia Militar PR – PMPR (Instituto Óliver)',
    'Preparatório Completo POLÍCIA PENAL do Distrito Federal PPDF - Instituto Óliver': 'Curso Polícia Penal DF – PPDF (Instituto Óliver)',
    'PC DF (Polícia Civil do Distrito Federal) - Analista de Apoio às Atividades Policiais - Agente Administrativo': 'Curso PCDF para Agente Administrativo',
    'PC DF (Polícia Civil do Distrito Federal) - Agente Policial de Custódia': 'Curso PCDF para Agente de Custódia',
    'MAPA PMTO: Método de Aprovação Policial Acelerado na Polícia Militar de Tocantins': 'Curso MAPA PMTO',
    'Curso Preparatório - SARGENTO PMESP': 'Curso para Sargento PMESP (concurso interno)',
    'PCSP - Curso de Informática - Edital Completo': 'Curso de Informática para a PCSP'
  };
  /* O que a página de venda informava em 28/12/2026. A chave é o código do link: se o link mudar no
     painel, a ficha deixa de aparecer. `nota` = [média, avaliações] e só é mostrada com 5 avaliações
     ou mais. `baixa` tira o curso da indicação principal. `interno` é concurso para quem já é policial.
     `tambem` lista as instituições vizinhas em que o curso ainda faz sentido. `chamada` diz em poucas
     palavras o que é o produto, quando o nome não diz: vai na linha do texto e na barra do celular. */
  const FICHAS = {
    k105806643y: { tambem: ['pmmg', 'ppmg', 'bmmg'], motivo: 'Feito para Investigador da Polícia Civil de Minas. Os módulos cobrem matérias que somaram 60 das 70 questões da última prova.',
      fatos: ['279 aulas em vídeo, com PDFs', 'Lei Orgânica da PCMG, Medicina Legal e Criminologia', 'Bônus com aulas de TAF', '1 ano de acesso, certificado e 7 dias de garantia'],
      cuidado: 'Não vimos módulo de Raciocínio Lógico nem de legislação extravagante. Pergunte se o conteúdo será atualizado quando sair o novo edital.' },
    q108086691j: { chamada: 'Curso que ensina a estudar', motivo: 'Ensina a estudar: foco, anotações, revisões e memorização. Serve para qualquer edital, mesmo antes de ele sair.',
      fatos: ['145 aulas (22 horas)', 'Exercícios e um calendário de revisões', 'Acesso vitalício, certificado e 7 dias de garantia'], nota: [5, 16],
      cuidado: 'É um curso de método. Ele não traz as matérias da prova.' },
    a105806523r: { tambem: ['bmrj'], motivo: 'Curso para Soldado da PMERJ, com as matérias da prova, simulado e aulas de TAF.', baixa: true,
      fatos: ['211 aulas em vídeo, com PDFs', '11 módulos, com a legislação da PMERJ', '1 ano de acesso, certificado e 7 dias de garantia'],
      cuidado: 'A média é 2,3 em 3 avaliações. Leia os comentários na Hotmart antes de decidir.' },
    r105806577i: { tambem: ['pmerj'], motivo: 'Curso para Soldado do CBMERJ, com foco nas matérias básicas da prova.',
      fatos: ['173 aulas em vídeo, com PDFs', 'Português, Matemática e Raciocínio Lógico', '1 ano de acesso, certificado e 7 dias de garantia'],
      cuidado: 'Compare os módulos com o edital do seu cargo antes de comprar.' },
    a105806621r: { motivo: 'Curso para Agente e Escrivão da Polícia Civil de Alagoas, com Português e as matérias de Direito.',
      fatos: ['225 aulas em vídeo, com PDFs', '8 módulos, com Penal e Processo Penal', '1 ano de acesso e 7 dias de garantia'],
      cuidado: 'Pergunte se o conteúdo será atualizado quando sair o novo edital.' },
    s105806340x: { motivo: 'Na prova de 2025, os blocos I e II (96 dos 120 itens) tinham o mesmo conteúdo para papiloscopista, agente e escrivão.',
      fatos: ['390 aulas em vídeo, com PDFs', 'Biologia, Física e Química, só do papiloscopista', 'Certificado e 7 dias de garantia'],
      cuidado: 'Para agente e escrivão falta Contabilidade. Confira também se as aulas seguem o edital de 2025.' },
    u105806117i: { motivo: 'Para revisar pouco por dia: perguntas e respostas curtas no aplicativo Anki.',
      fatos: ['Cerca de 2.500 cartões', 'Separados por matéria e assunto', '7 dias de garantia'],
      cuidado: 'O material segue o edital de 2021. Compare com o edital mais recente.' },
    k105806028d: { motivo: 'Para revisar pouco por dia: perguntas e respostas curtas no aplicativo Anki.',
      fatos: ['Cerca de 2.500 cartões', 'Inclui Arquivologia, cobrada do escrivão', '7 dias de garantia'],
      cuidado: 'O material segue o edital de 2021. Compare com o edital mais recente.' },
    s105806487w: { motivo: 'Para revisar pouco por dia: perguntas e respostas curtas no aplicativo Anki.',
      fatos: ['Cerca de 2.500 cartões', 'Com Trânsito, Física e Geopolítica', '7 dias de garantia'],
      cuidado: 'O material segue o edital de 2021, o último da PRF.' },
    k105806438n: { motivo: 'Junta videoaulas, revisão e simulados, com um cronograma de metas.',
      fatos: ['Vídeos, PDFs, flashcards e mapas mentais', 'Encontros ao vivo e grupo de alunos', '7 dias de garantia'],
      cuidado: 'Ainda não tem avaliações na Hotmart. Pergunte quais aulas já estão liberadas.' },
    p105806761u: { tambem: ['pcdf'], motivo: 'Preparatório completo para a Polícia Penal do DF, da prova objetiva ao teste físico.',
      fatos: ['100 aulas, apostilas em PDF e simulados', 'Aulas de TAF, exames médicos e investigação social', 'Promete atualização depois do edital', '1 ano de acesso, certificado e 7 dias de garantia'],
      cuidado: 'Ainda tem poucas avaliações (3).' },
    p105806831o: { tambem: ['ppdf'], motivo: 'Para o cargo administrativo da PCDF, com as matérias básicas da prova.',
      fatos: ['Português, Raciocínio Lógico e Informática', 'Direito Administrativo e Constitucional', '1 ano de acesso e 7 dias de garantia'],
      cuidado: 'Não é o curso de Agente nem o de Escrivão de Polícia.' },
    a105806871q: { tambem: ['ppdf'], motivo: 'Para Agente Policial de Custódia da PCDF, com Português, Informática e as matérias de Direito.',
      fatos: ['7 módulos, com Penal e Processo Penal', 'Bônus com aulas de TAF', '1 ano de acesso e 7 dias de garantia'],
      cuidado: 'Pergunte se o conteúdo será atualizado quando sair o novo edital.' },
    p105668763h: { motivo: 'Curso para a PM do Tocantins, com aulas curtas e as leis em áudio.',
      fatos: ['PDFs, mapas mentais e grupo de suporte', 'Bônus de redação e de cronograma de estudos', '1 ano de acesso e 7 dias de garantia'] },
    k105562579s: { motivo: 'Só Informática, com teoria e exercícios no estilo da banca VUNESP.',
      fatos: ['24 horas de aula', 'Vídeos, PDFs e listas de questões', '7 dias de garantia'],
      cuidado: 'Confira se a próxima prova será da mesma banca.' },
    q105560013f: { motivo: 'Para o soldado ou cabo que vai prestar o concurso interno de Sargento.', interno: true,
      fatos: ['100 aulas (200 horas)', 'Análise do edital, Penal e Português', '7 dias de garantia'],
      cuidado: 'Não serve para o concurso de Soldado, aberto ao público.' },
    u105563061c: { motivo: 'Livro digital sobre memória, concentração e organização do tempo para concursos.',
      fatos: ['PDF de 119 páginas', '7 dias de garantia'] },
    c105562969m: { motivo: 'Para quem começa a estudar e não consegue manter a rotina.',
      fatos: ['PDF de 78 páginas e 4 textos extras', '21 dias de garantia'] }
  };
  /* Assuntos das páginas sem instituição e da parte "já está na carreira". Cada padrão rende um item. */
  const BOTA = /^(?!.*motociclista).*(?:coturno|\bbota\b)/;
  const TEMAS = {
    taf: [/^barra fixa/, /barra fixa|paralelas/, /\btaf\b/, /cronometro/, /corrida/, /cantil/, /smartwatch/],
    calcado: [BOTA, /meia militar/, /palmilha/],
    enxoval: [BOTA, /meia militar/, /cinto.*fivela/, /organizador/, /mochila/, /lanterna/],
    militar: [BOTA, /meia militar/, /palmilha/, /lanterna/],
    civil: [/mochila/, /lanterna/, BOTA, /organizador/]
  };
  const normalizar = texto => String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[()[\]{}.,;:|/\\_+\-–—]+/g, ' ').replace(/\s+/g, ' ').trim();
  const lista = valor => (Array.isArray(valor) ? valor : String(valor || '').split(',')).map(v => String(v || '').trim().toLowerCase()).filter(Boolean);
  function texto(produto) {
    return normalizar([produto?.titulo, produto?.descricao, ...(Array.isArray(produto?.meta) ? produto.meta : []),
      ...(Array.isArray(produto?.badges) ? produto.badges : []), produto?.imagem?.alt].filter(Boolean).join(' '));
  }
  /* Código do link, igual ao que a Hotmart e a Shopee mostram no fim do endereço. */
  const codigo = href => String(href || '').split(/[?#]/)[0].split('/').filter(Boolean).pop()?.toLowerCase() || '';
  /* Produto incluído pela revisão traz a própria ficha; a nota mais recente vem da conferência diária. */
  function ficha(produto) {
    const id = codigo(produto?.href), links = root.UNISEGPUB_LINKS_PRODUTOS, dados = FICHAS[id] || links?.ficha?.(id), nota = links?.nota?.(id);
    return dados ? (nota ? { ...dados, nota } : dados) : null;
  }
  function uf(inst) {
    const valor = String(inst || '').toLowerCase().trim();
    if (FEDERAIS.has(valor)) return 'br';
    // PMERJ, PMESP e CBMERJ terminam na sigla do estado; o mesmo vale para as demais.
    return UFS.has(valor.slice(-2)) ? valor.slice(-2) : '';
  }
  const classificados = new Map();
  /* O painel marca todo produto novo só com {geral: true}. Essa marca não vence a sigla escrita no nome:
     "Curso PMMG" é da PMMG. Filtro com instituição, estado ou escopo continua valendo como está. */
  const soGeral = filtro => filtro.geral === true && Object.keys(filtro).length === 1;
  function classificar(produto) {
    const filtro = produto?.filtro || produto?.filter;
    if (filtro && !soGeral(filtro)) {
      const instituicoes = lista(filtro.instituicoes || filtro.insts || filtro.inst), ufs = lista(filtro.ufs || filtro.uf);
      const geral = filtro.geral === true || filtro.escopo === 'geral' || filtro.scope === 'general';
      return { geral: geral || (!instituicoes.length && !ufs.length), instituicoes, ufs };
    }
    const base = texto(produto), titulo = normalizar(produto?.titulo), chave = titulo + '|' + base;
    if (!classificados.has(chave)) {
      const regras = REGRAS.filter(([, , geral, noTitulo]) => geral.test(base) || noTitulo?.test(titulo));
      classificados.set(chave, { geral: !regras.length, instituicoes: [...new Set(regras.map(r => r[0]))], ufs: [...new Set(regras.map(r => r[1]))] });
    }
    return classificados.get(chave);
  }
  function tipo(produto, categoria = '') {
    const base = texto(produto);
    if (/^cursos/.test(categoria)) return /material digital/.test(base) ? 'livro' : 'curso';
    if (/^livros/.test(categoria)) return 'livro';
    if (/apostila|questoes comentadas/.test(base)) return 'apostila';
    if (/barra fixa|paralelas|\btaf\b/.test(base)) return 'treino';
    if (/corrida|cronometro|smartwatch/.test(normalizar(produto?.titulo))) return 'corrida';
    return 'equipamento';
  }
  /* Nomes que cabem em "Compra feita na …". Loja fora da lista aparece como "loja parceira". */
  const LOJAS = [[/(^|\.)hotmart\.com$/, 'Hotmart'], [/(^|\.)shopee\.com\.br$|^shope\.ee$/, 'Shopee'], [/(^|\.)estrategiaconcursos\.com\.br$/, 'Estratégia Concursos'],
    [/(^|\.)novaconcursos\.com\.br$/, 'Nova Concursos'], [/(^|\.)amazon\.com\.br$|^amzn\.to$/, 'Amazon']];
  function loja(href) {
    try { const host = new URL(href).hostname; return LOJAS.find(([padrao]) => padrao.test(host))?.[1] || 'loja parceira'; } catch { return 'loja parceira'; }
  }
  function apresentar(produto, categoria) {
    const grupo = tipo(produto, categoria), nomeLoja = loja(produto.href), f = ficha(produto);
    const cta = produto.cta && !/^(ver na loja|conhecer o produto)/i.test(produto.cta) ? produto.cta
      : nomeLoja === 'Shopee' ? 'Ver preço na Shopee' : grupo === 'curso' ? 'Ver aulas e preço'
      : nomeLoja === 'Hotmart' || ['livro', 'apostila'].includes(grupo) ? 'Ver conteúdo e preço' : 'Ver preço na loja';
    const nota = f?.nota && f.nota[1] >= 5 ? [`Nota ${f.nota[0].toLocaleString('pt-BR', { minimumFractionDigits: 1 })} em ${f.nota[1].toLocaleString('pt-BR')} avaliações na Hotmart`] : [];
    return { tipo: grupo, rotulo: ROTULOS[grupo], loja: nomeLoja, titulo: NOMES[produto.titulo] || produto.titulo || 'Produto', cta,
      chamada: f?.chamada || '', motivo: f?.motivo || '', fatos: f ? [...f.fatos.slice(0, 1), ...nota, ...f.fatos.slice(1)] : [], cuidado: f?.cuidado || '', alerta: f?.baixa ? f.cuidado : '' };
  }
  const interno = produto => Boolean(ficha(produto)?.interno) || /concursos? internos?/.test(texto(produto));
  /* Quanto maior, mais perto do topo. Produto de outra instituição não é oferecido fora dela. */
  function pontuar(produto, categoria, inst = '') {
    const c = classificar(produto), grupo = tipo(produto, categoria), base = texto(produto);
    let pontos = { curso: 50, apostila: 44, livro: /concurs/.test(base) ? 43 : /estud|memor|procrastin/.test(base) ? 40 : 24, treino: 36, corrida: 20, equipamento: 10 }[grupo];
    if (produto.destaque) pontos += 15;
    if (ficha(produto)?.baixa) pontos -= 20;
    if (interno(produto)) pontos -= 12;
    if (/administrativo/.test(base)) pontos -= 4;
    if (/delegado|perito/.test(normalizar(produto.titulo))) pontos -= 3;
    if (/cronometro/.test(normalizar(produto.titulo))) pontos += 2;
    if (!inst) return c.geral ? pontos + 20 : pontos;
    if (c.instituicoes.includes(inst)) return pontos + 100;
    if (c.geral) return pontos + 20;
    const f = ficha(produto);
    if (f) return f.tambem?.includes(inst) ? pontos : -1;
    return c.ufs.includes(uf(inst)) && uf(inst) !== 'br' && !['equipamento', 'corrida'].includes(grupo) ? pontos : -1;
  }
  function ordenar(produtos, categoria, inst = '') {
    return produtos.map((produto, i) => ({ produto, i, pontos: pontuar(produto, categoria, inst) }))
      .sort((a, b) => b.pontos - a.pontos || a.i - b.i).map(item => item.produto);
  }
  /* Até `limite` itens variados, sem repetir link. O primeiro é a indicação principal.
     `treino: 'corrida'` serve às instituições cujo teste físico não cobra barra fixa.
     `tema` troca a seleção pelos assuntos de TEMAS e `fora` recebe links já mostrados na página. */
  function selecionar(catalogo, { inst = '', limite = 3, permitido = () => true, treino = 'treino', tema = '', fora = [] } = {}) {
    const itens = Object.entries(catalogo || {}).filter(([, v]) => Array.isArray(v))
      .flatMap(([categoria, produtos]) => produtos.map(produto => ({ ...produto, categoria })))
      .filter(p => p.ativo !== false && p.titulo && p.imagem?.src && permitido(p.href) && !fora.includes(p.href))
      .map((p, i) => ({ p, i, pontos: pontuar(p, p.categoria, inst), grupo: tipo(p, p.categoria), c: classificar(p), titulo: normalizar(p.titulo), interno: interno(p), baixa: Boolean(ficha(p)?.baixa) }))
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
    const material = item => !['equipamento', 'corrida'].includes(item.grupo);
    const daCasa = item => Boolean(inst) && item.c.instituicoes.includes(inst);
    if (TEMAS[tema]) {
      if (tema === 'militar' || tema === 'civil') { incluir(item => daCasa(item) && item.interno, 1); incluir(item => daCasa(item) && item.grupo === 'equipamento', 1); }
      for (let volta = 0; volta < 2; volta++) TEMAS[tema].forEach(padrao => { if (!escolhidos.some(p => padrao.test(normalizar(p.titulo))) || volta) incluir(item => item.c.geral && padrao.test(item.titulo), 1); });
      return escolhidos;
    }
    const estudo = item => item.c.geral && ['curso', 'apostila', 'livro'].includes(item.grupo);
    incluir(item => daCasa(item) && material(item) && !item.interno && !item.baixa, 2);
    incluir(estudo, 1);
    incluir(item => item.c.geral && item.grupo === (treino === 'corrida' ? 'corrida' : 'treino'), 1);
    incluir(item => !item.c.geral && material(item) && !item.interno, 1);
    incluir(estudo, limite);
    incluir(() => true, limite);
    return escolhidos;
  }
  root.UNISEGPUB_RELEVANCIA = Object.freeze({ normalizar, texto, uf, codigo, ficha, classificar, tipo, apresentar, pontuar, ordenar, selecionar });
})(typeof window === 'undefined' ? globalThis : window);
