/* ============================================================
   UniSegPub — Renderização da vitrine de produtos
   Cria os cards da aba Produtos a partir do dataset UNISEGPUB_PRODUTOS (Supabase).
   Também controla o filtro próprio da aba Produtos por instituição/UF.
   ============================================================ */
(function () {
  'use strict';

  const AVISO_AFILIADO_PADRAO = 'Exposição do produto em formato de afiliado.';
  const CATEGORIAS_PRODUTOS_JSON = {
    livrosEbooks: 'js/data/produtos-livros-ebooks.json'
  };

  const FILTRO_PRODUTOS_SELECT_ID = 'produtos_instituicao';
  const FILTRO_PRODUTOS_STATUS_ID = 'produtos-filtro-status';
  /* Classificação, nomes curtos e ordem ficam em js/services/produtos-relevancia.js. */
  const R = window.UNISEGPUB_RELEVANCIA;
  const ITENS_POR_SECAO = 6;
  const secoesAbertas = new Set();

  let filtroProdutosAtual = '';
  let buscaVitrine = '';
  let categoriaVitrine = '';

  function setAttr(element, name, value) {
    if (value === undefined || value === null || value === '') return;
    element.setAttribute(name, String(value));
  }

  function applyAttributes(element, attrs) {
    if (!attrs) return;
    Object.entries(attrs).forEach(([name, value]) => setAttr(element, name, value));
  }

  function createElement(tagName, classNames, text) {
    const element = document.createElement(tagName);
    if (Array.isArray(classNames) && classNames.length) {
      element.className = classNames.join(' ');
    } else if (typeof classNames === 'string' && classNames) {
      element.className = classNames;
    }
    if (text !== undefined && text !== null) element.textContent = text;
    return element;
  }

  function produtoCombinaComFiltro(produto, instSelecionada) {
    const inst = String(instSelecionada || '').toLowerCase().trim();
    if (!inst) return true;
    const filtro = R.classificar(produto), uf = R.uf(inst);
    return filtro.geral || filtro.instituicoes.includes(inst) || Boolean(uf && uf !== 'br' && filtro.ufs.includes(uf));
  }

  function getProdutosFiltrados(produtos) {
    return produtos.filter(produto => produto.ativo !== false && window.UNISEGPUB_LINKS_PRODUTOS?.permitido(produto.href)
      && produtoCombinaComFiltro(produto, filtroProdutosAtual)
      && R.normalizar(buscaVitrine).split(' ').filter(Boolean).every(termo => R.texto(produto).includes(termo)));
  }

  function createProductCard(produto, categoria) {
    const vitrine = R.apresentar(produto, categoria);
    const card = document.createElement('a');
    card.className = Array.isArray(produto.classes) && produto.classes.length
      ? produto.classes.join(' ')
      : 'curso-card produto-card';

    setAttr(card, 'href', produto.href);
    setAttr(card, 'aria-label', `${vitrine.titulo}. ${vitrine.cta} (abre a ${vitrine.loja})`);
    setAttr(card, 'rel', [...new Set((produto.rel || 'noopener noreferrer').split(/\s+/).concat(['sponsored', 'noopener', 'noreferrer']))].join(' '));
    setAttr(card, 'target', produto.target || '_blank');
    applyAttributes(card, produto.dataAttrs);

    const filtroProduto = R.classificar(produto);
    card.dataset.produtoEscopo = filtroProduto.geral ? 'geral' : 'institucional';
    if (filtroProduto.instituicoes?.length) card.dataset.produtoInstituicoes = filtroProduto.instituicoes.join(',');
    if (filtroProduto.ufs?.length) card.dataset.produtoUfs = filtroProduto.ufs.join(',');

    const imagemConfig = produto.imagem || {};
    const imagemWrap = createElement('div', imagemConfig.wrapClasses || ['produto-imagem']);
    imagemWrap.setAttribute('aria-hidden', 'true');

    const imagem = document.createElement('img');
    setAttr(imagem, 'alt', imagemConfig.alt || produto.titulo || 'Produto');
    setAttr(imagem, 'src', imagemConfig.src);
    setAttr(imagem, 'decoding', imagemConfig.decoding || 'async');
    setAttr(imagem, 'loading', imagemConfig.loading || 'lazy');
    applyAttributes(imagem, imagemConfig.dataAttrs);
    imagemWrap.appendChild(imagem);
    card.appendChild(imagemWrap);

    const corpo = createElement('div', 'vitrine-card-body');
    card.appendChild(corpo);
    corpo.appendChild(createElement('span', 'vitrine-loja', `${vitrine.rotulo} · ${vitrine.loja}`));

    if (produto.adLabel) {
      corpo.appendChild(createElement('span', 'ad-label', produto.adLabel));
    }

    /* Com ficha conferida, o cartão mostra os dados do produto no lugar das etiquetas do painel. */
    if (!vitrine.fatos.length && Array.isArray(produto.badges)) {
      produto.badges.forEach(badge => {
        if (badge) corpo.appendChild(createElement('span', 'curso-badge', badge));
      });
    }

    corpo.appendChild(createElement('h3', '', vitrine.titulo));

    const descricao = document.createElement('p');
    descricao.appendChild(document.createTextNode(vitrine.motivo || produto.descricao || ''));
    const avisoAfiliado = produto.avisoAfiliado || AVISO_AFILIADO_PADRAO;
    if (avisoAfiliado) {
      descricao.appendChild(document.createTextNode(' '));
      descricao.appendChild(createElement('span', 'descricao-afiliado', avisoAfiliado));
    }
    corpo.appendChild(descricao);

    if (vitrine.fatos.length) {
      const fatos = createElement('ul', 'vitrine-fatos');
      fatos.append(...vitrine.fatos.map(fato => createElement('li', '', fato)));
      corpo.appendChild(fatos);
      if (vitrine.cuidado) {
        const cuidado = createElement('p', 'vitrine-cuidado');
        cuidado.append(createElement('strong', '', 'Antes de comprar: '), vitrine.cuidado);
        corpo.appendChild(cuidado);
      }
    } else if (Array.isArray(produto.meta) && produto.meta.length) {
      const meta = createElement('div', 'curso-meta');
      setAttr(meta, 'aria-label', produto.metaAriaLabel || 'Destaques do produto');
      produto.meta.forEach(item => {
        if (item) meta.appendChild(createElement('span', '', item));
      });
      corpo.appendChild(meta);
    }

    corpo.appendChild(createElement('span', 'curso-cta', vitrine.cta));
    return card;
  }

  function normalizarCategoriaJson(categoria, payload) {
    if (Array.isArray(payload)) return payload;
    if (payload && Array.isArray(payload[categoria])) return payload[categoria];
    return null;
  }

  function aplicarFallbackCategoriasJson() {
    const base = window.UNISEGPUB_PRODUTOS;
    const fallback = window.UNISEGPUB_PRODUTOS_JSON_FALLBACKS || {};
    if (!base) return;

    Object.keys(CATEGORIAS_PRODUTOS_JSON).forEach(categoria => {
      if (!Array.isArray(base[categoria]) && Array.isArray(fallback[categoria])) {
        base[categoria] = fallback[categoria];
      }
    });
  }

  async function carregarCategoriasJson() {
    const base = window.UNISEGPUB_PRODUTOS;
    const fallback = window.UNISEGPUB_PRODUTOS_JSON_FALLBACKS || {};
    if (!base || typeof fetch !== 'function') return;

    await Promise.all(Object.entries(CATEGORIAS_PRODUTOS_JSON).map(async ([categoria, url]) => {
        if (Array.isArray(base[categoria])) return; // Edições do admin têm prioridade sobre o fallback local.
      try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const payload = await response.json();
        const produtos = normalizarCategoriaJson(categoria, payload);
        if (!Array.isArray(produtos)) throw new Error('Formato de dados inválido');
        base[categoria] = produtos;
      } catch (error) {
        if (Array.isArray(fallback[categoria])) {
          base[categoria] = fallback[categoria];
        }
        if (window.console && typeof window.console.warn === 'function') {
          window.console.warn(`UniSegPub: usando fallback para ${categoria}.`, error);
        }
      }
    }));
  }

  function garantirOpcoesFederaisFiltro(select) {
    if (!select) return;

    const opcoesFederais = [
      ['pf', 'PF - Polícia Federal'],
      ['prf', 'PRF - Polícia Rodoviária Federal']
    ];

    const grupoExistente = Array.from(select.querySelectorAll('optgroup'))
      .find(grupo => /federal/i.test(grupo.label || ''));
    const grupoFederal = grupoExistente || document.createElement('optgroup');
    grupoFederal.label = grupoFederal.label || 'Instituições Federais';

    opcoesFederais.forEach(([valor, label]) => {
      if (Array.from(select.options || []).some(option => option.value === valor)) return;
      const option = document.createElement('option');
      option.value = valor;
      option.textContent = label;
      grupoFederal.appendChild(option);
    });

    if (!grupoExistente && grupoFederal.children.length) {
      const referencia = select.children && select.children.length > 1 ? select.children[1] : null;
      select.insertBefore(grupoFederal, referencia);
    }
  }

  function getLabelFiltroAtual() {
    const select = document.getElementById(FILTRO_PRODUTOS_SELECT_ID);
    if (!select || !filtroProdutosAtual) return '';
    const option = Array.from(select.options || []).find(opt => opt.value === filtroProdutosAtual);
    return option ? option.textContent.trim() : filtroProdutosAtual.toUpperCase();
  }

  function atualizarStatusFiltro(totalVisivel) {
    const status = document.getElementById(FILTRO_PRODUTOS_STATUS_ID);
    if (!status) return;

    if (!filtroProdutosAtual) {
      status.textContent = `${totalVisivel} itens nesta seleção. Consulte preços e condições diretamente na loja.`;
      return;
    }

    const sigla = getLabelFiltroAtual().split(' - ')[0];
    const temProprio = Object.values(window.UNISEGPUB_PRODUTOS || {}).filter(Array.isArray).flat()
      .some(produto => getProdutosFiltrados([produto]).length && R.classificar(produto).instituicoes.includes(filtroProdutosAtual));
    status.textContent = temProprio
      ? `${totalVisivel} itens para ${sigla}: primeiro os da instituição, depois os que servem para qualquer carreira.`
      : `Ainda não temos curso só para ${sigla}. Estes ${totalVisivel} itens servem para qualquer carreira policial ou são do mesmo estado.`;
  }

  function renderProdutos() {
    const base = window.UNISEGPUB_PRODUTOS;
    if (!base) return;

    let totalVisivel = 0;

    document.querySelectorAll('[data-produtos-categoria]').forEach(container => {
      // Uma seção pode reunir várias categorias do painel, separadas por espaço.
      const categorias = container.getAttribute('data-produtos-categoria').split(' ').filter(nome => Array.isArray(base[nome]));
      if (!categorias.length) return;
      const [categoria] = categorias;
      const produtos = categorias.flatMap(nome => base[nome]);
      const limite = Number(container.dataset.limite) || ITENS_POR_SECAO;

      const categoriaAtiva = !categoriaVitrine || categoriaVitrine === categoria || (categoriaVitrine === 'cursos' && categoria.startsWith('cursos'));
      const produtosFiltrados = categoriaAtiva ? getProdutosFiltrados(produtos) : [];
      totalVisivel += produtosFiltrados.length;
      container.hidden = produtosFiltrados.length === 0;
      const secao = container.closest('[data-produtos-section]');
      if (secao) secao.hidden = container.hidden;
      const ordenados = R.ordenar(produtosFiltrados, categoria, filtroProdutosAtual);
      const inteira = secoesAbertas.has(categoria) || Boolean(buscaVitrine.trim());
      container.replaceChildren(...(inteira ? ordenados : ordenados.slice(0, limite)).map(produto => createProductCard(produto, categoria)));
      atualizarVerMais(container, categoria, inteira ? 0 : ordenados.length - limite);
    });

    atualizarStatusFiltro(totalVisivel);
    marcarAtalho();
    const vazio = document.getElementById('vitrine-vazia');
    if (vazio) vazio.hidden = totalVisivel > 0;
    document.dispatchEvent(new Event('vitrine:renderizada'));
  }

  function atualizarVerMais(container, categoria, restantes) {
    let botao = container.nextElementSibling;
    if (!botao?.matches('[data-ver-mais]')) {
      if (restantes <= 0) return;
      botao = createElement('button', 'vitrine-ver-mais');
      botao.type = 'button';
      botao.dataset.verMais = categoria;
      botao.addEventListener('click', () => {
        const proximo = container.children.length;
        secoesAbertas.add(categoria);
        renderProdutos();
        container.children[proximo]?.focus({ preventScroll: true });
      });
      container.after(botao);
    }
    botao.hidden = restantes <= 0;
    botao.textContent = `Mostrar mais ${restantes} ${restantes === 1 ? 'item' : 'itens'}`;
  }

  /* Atalhos só para instituições que têm produto próprio ativo no catálogo. */
  function montarAtalhosInstituicao() {
    const grupo = document.getElementById('vitrine-instituicoes');
    const select = document.getElementById(FILTRO_PRODUTOS_SELECT_ID);
    const base = window.UNISEGPUB_PRODUTOS;
    if (!grupo || !select || !base) return;
    const contagem = new Map();
    Object.values(base).filter(Array.isArray).flat()
      .filter(produto => produto.ativo !== false && window.UNISEGPUB_LINKS_PRODUTOS?.permitido(produto.href))
      .forEach(produto => R.classificar(produto).instituicoes.forEach(inst => contagem.set(inst, (contagem.get(inst) || 0) + 1)));
    const opcoes = [...contagem].filter(([inst]) => [...select.options].some(o => o.value === inst)).sort((a, b) => b[1] - a[1]);
    grupo.closest('[data-vitrine-atalhos]').hidden = !opcoes.length;
    grupo.replaceChildren(...opcoes.map(([inst]) => {
      const botao = createElement('button', '', [...select.options].find(o => o.value === inst).textContent.split(/ [-–—·] /)[0].trim());
      botao.type = 'button';
      botao.dataset.vitrineInst = inst;
      botao.addEventListener('click', () => {
        escolherInstituicao(filtroProdutosAtual === inst ? '' : inst);
        if (filtroProdutosAtual) document.querySelector('[data-produtos-section]:not([hidden])')?.scrollIntoView({ block: 'start' });
      });
      return botao;
    }));
    marcarAtalho();
  }

  function marcarAtalho() {
    document.querySelectorAll('[data-vitrine-inst]').forEach(botao => {
      const ativo = botao.dataset.vitrineInst === filtroProdutosAtual;
      botao.classList.toggle('is-active', ativo);
      botao.setAttribute('aria-pressed', String(ativo));
    });
  }

  function escolherInstituicao(inst) {
    const select = document.getElementById(FILTRO_PRODUTOS_SELECT_ID);
    if (select) select.value = inst;
    filtroProdutosAtual = select ? select.value : inst;
    renderProdutos();
  }

  function montarSelectFiltroProdutos() {
    const select = document.getElementById(FILTRO_PRODUTOS_SELECT_ID);
    if (!select || select.dataset.filtroProdutosInicializado === 'true') return;

    const montarSelect = window.montarSelectInstituicoes || (typeof montarSelectInstituicoes === 'function' ? montarSelectInstituicoes : null);
    if (typeof montarSelect === 'function') {
      montarSelect(select);
    } else if (!select.options || select.options.length <= 1) {
      [
        ['pf', 'PF - Polícia Federal'],
        ['prf', 'PRF - Polícia Rodoviária Federal'],
        ['pmesp', 'PMESP - Polícia Militar de São Paulo'],
        ['pcsp', 'PCSP - Polícia Civil de São Paulo'],
        ['pmerj', 'PMERJ - Polícia Militar do Rio de Janeiro'],
        ['bmrj', 'CBMERJ - Corpo de Bombeiros Militar do Rio de Janeiro'],
        ['pcal', 'PCAL - Polícia Civil de Alagoas'],
        ['pcmg', 'PCMG - Polícia Civil de Minas Gerais'],
        ['ppdf', 'PPDF - Polícia Penal do Distrito Federal'],
        ['pcdf', 'PCDF - Polícia Civil do Distrito Federal'],
        ['pmto', 'PMTO - Polícia Militar do Tocantins']
      ].forEach(([valor, label]) => {
        const option = document.createElement('option');
        option.value = valor;
        option.textContent = label;
        select.appendChild(option);
      });
    }

    garantirOpcoesFederaisFiltro(select);

    const primeiraOpcao = select.options && select.options[0];
    if (primeiraOpcao) {
      primeiraOpcao.disabled = false;
      primeiraOpcao.selected = true;
      primeiraOpcao.value = '';
      primeiraOpcao.textContent = 'Todos os produtos';
    }

    const pedida = String(new URLSearchParams(location.search).get('inst') || '').toLowerCase();
    if (pedida && [...select.options].some(option => option.value === pedida)) select.value = pedida;
    filtroProdutosAtual = select.value || '';
    select.dataset.filtroProdutosInicializado = 'true';
    select.addEventListener('change', event => {
      filtroProdutosAtual = event.currentTarget.value || '';
      renderProdutos();
    });
  }

  function iniciarBuscaVitrine() {
    const input = document.getElementById('vitrine-busca');
    if (!input || input.dataset.inicializado) return;
    input.dataset.inicializado = 'true';
    input.value = new URLSearchParams(location.search).get('q') || '';
    buscaVitrine = input.value;
    input.addEventListener('input', () => { buscaVitrine = input.value; renderProdutos(); });
    document.querySelectorAll('[data-vitrine-categoria]').forEach(btn => btn.addEventListener('click', () => {
      categoriaVitrine = btn.dataset.vitrineCategoria;
      document.querySelectorAll('[data-vitrine-categoria]').forEach(item => { item.classList.toggle('is-active', item === btn); item.setAttribute('aria-pressed', String(item === btn)); });
      renderProdutos();
    }));
    document.getElementById('vitrine-limpar')?.addEventListener('click', () => {
      input.value = ''; buscaVitrine = ''; filtroProdutosAtual = ''; categoriaVitrine = '';
      document.getElementById(FILTRO_PRODUTOS_SELECT_ID).value = '';
      document.querySelectorAll('[data-vitrine-categoria]').forEach(btn => { const active = btn.dataset.vitrineCategoria === ''; btn.classList.toggle('is-active', active); btn.setAttribute('aria-pressed', String(active)); });
      secoesAbertas.clear();
      renderProdutos();
    });
  }

  function iniciarProdutos() {
    iniciarBuscaVitrine();
    montarSelectFiltroProdutos();
    aplicarFallbackCategoriasJson();
    montarAtalhosInstituicao();
    renderProdutos();

    carregarCategoriasJson().then(() => {
      renderProdutos();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciarProdutos, { once: true });
  } else {
    iniciarProdutos();
  }

  /* Dados do portal chegam do Supabase após o primeiro render: refaz a vitrine. */
  document.addEventListener('dados-portal:pronto', iniciarProdutos);
})();
