/* Ações judiciais: escolha da corporação, filtro por carreira e links que abrem o cartão certo.
   O conteúdo já vem pronto no HTML (scripts/build-acoes.py); aqui nada é baixado. */
(() => {
  'use strict';
  const $ = (seletor, raiz = document) => raiz.querySelector(seletor);
  const $$ = (seletor, raiz = document) => [...raiz.querySelectorAll(seletor)];
  const campo = $('#acoes-instituicao'), painel = $('#sua-corporacao'), lista = $('#lista-acoes');
  const assuntos = $$('.acao-assunto'), botoes = $$('#acoes-filtro button');
  const aviso = $('#acoes-escolha-status'), avisoInicial = aviso.textContent;

  function criar(tag, propriedades = {}, ...filhos) {
    const no = Object.assign(document.createElement(tag), propriedades);
    no.append(...filhos);
    return no;
  }
  /* Cópia para o painel: sem id, para não repetir âncora, e sem o efeito de entrada, que só vale para o original. */
  function copiar(no) {
    const copia = no.cloneNode(true);
    copia.removeAttribute('id');
    copia.classList.remove('usp-revelar', 'usp-revelado');
    return copia;
  }
  const contar = (total, um, varios) => `${total} ${total === 1 ? um : varios}`;

  function filtrar(carreira) {
    $$('#assuntos [data-publicos]').forEach(item => {
      item.hidden = Boolean(carreira) && !item.dataset.publicos.split(' ').includes(carreira);
    });
    $$('.acao-familia').forEach(familia => { familia.hidden = !$('.acao-assunto:not([hidden])', familia); });
    botoes.forEach(botao => botao.setAttribute('aria-pressed', String(botao.dataset.filtro === carreira)));
    const visiveis = assuntos.filter(assunto => !assunto.hidden).length;
    $('#acoes-filtro-status').textContent = carreira
      ? `Mostrando ${visiveis} de ${assuntos.length} assuntos: só o que vale para ${botoes.find(b => b.dataset.filtro === carreira).textContent}.`
      : `Mostrando os ${assuntos.length} assuntos.`;
  }

  function bloco(titulo, itens) {
    return itens.length ? [criar('div', { className: 'acao-bloco' }, criar('h4', { textContent: titulo }), criar('ul', {}, ...itens))] : [];
  }

  function mostrar(inst) {
    const url = new URL(location.href);
    url.searchParams.delete('instituicao');
    if (inst) url.searchParams.set('inst', inst); else url.searchParams.delete('inst');
    history.replaceState(null, '', url);

    const { sigla, nome, carreira = '', brasao } = campo.selectedOptions[0].dataset;
    filtrar(carreira);
    painel.hidden = !inst;
    lista.replaceChildren();
    aviso.textContent = avisoInicial;
    if (!inst) return;

    const daqui = seletor => $$(`#estados ${seletor}[data-inst~="${inst}"]`).map(copiar);
    const decisoes = daqui('.acao-decisao');
    const gerais = assuntos.filter(assunto => !assunto.hidden);
    const atalho = (href, texto) => criar('li', {}, criar('a', { href, textContent: texto }));

    $('#txt-inst-acoes').textContent = sigla;
    $('#acoes-nome').textContent = nome;
    $('#acoes-brasao').replaceChildren(criar('img', { src: brasao, alt: '', width: 88, height: 100 }));
    aviso.textContent = `${sigla}: ${decisoes.length ? contar(decisoes.length, 'decisão própria', 'decisões próprias') : 'nenhuma decisão própria'} e ${gerais.length} assuntos gerais.`;
    lista.append(
      criar('h3', { textContent: `Decisões que citam a ${sigla}` }),
      decisoes.length
        ? criar('div', { className: 'acao-grade' }, ...decisoes)
        : criar('p', { textContent: 'Nesta revisão, não encontramos decisão do STF ou do STJ que cite só esta corporação. Valem as decisões gerais da carreira e a lei do estado.' }),
      criar('h3', { textContent: 'Assuntos gerais da sua carreira' }),
      criar('ul', { className: 'acao-gerais' }, ...gerais.map(assunto => criar('li', {}, criar('a', { href: `#${assunto.id}` },
        copiar($('.acao-etiqueta', assunto)), criar('strong', { textContent: $('h4', assunto).textContent }))))),
      criar('div', { className: 'acao-blocos' },
        ...bloco('O STF deixou para a Justiça do estado', daqui('[data-lista="lei-local"] li')),
        ...bloco('Leis para consultar', daqui('[data-lista="leis"] li')),
        ...bloco(`Mais sobre a ${sigla}`, [
          atalho(`remuneracao.html?inst=${inst}`, 'Salário e lei em vigor'),
          atalho(`concursos.html?inst=${inst}`, 'Concursos'),
          atalho('associacoes-sindicatos.html', 'Associações e sindicatos'),
          atalho('direitos.html', 'Direitos e vantagens'),
        ])),
    );
  }

  /* Abre o cartão apontado pelo endereço, mesmo dentro de um assunto fechado ou filtrado. */
  function abrirAlvo() {
    const alvo = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (!alvo) return;
    if (alvo.closest('[hidden]')) filtrar('');
    for (let caixa = alvo.closest('details'); caixa; caixa = caixa.parentElement.closest('details')) caixa.open = true;
    alvo.scrollIntoView();
  }

  campo.addEventListener('change', () => mostrar(campo.value));
  $('#acoes-escolha').addEventListener('submit', evento => {
    evento.preventDefault();
    if (!campo.value) {
      aviso.textContent = 'Escolha a sua corporação na lista.';
      campo.focus();
      return;
    }
    painel.scrollIntoView();
    $('#txt-inst-acoes').focus({ preventScroll: true });
  });
  $('#acoes-limpar').addEventListener('click', () => {
    campo.value = '';
    mostrar('');
    campo.focus();
  });
  botoes.forEach(botao => botao.addEventListener('click', () => filtrar(botao.dataset.filtro)));
  addEventListener('hashchange', abrirAlvo);
  document.addEventListener('click', evento => {
    const link = evento.target.closest('a[href^="#"]');
    if (link && link.hash === location.hash) abrirAlvo();
  });

  $('#acoes-filtro').hidden = false;
  const parametros = new URLSearchParams(location.search);
  campo.value = parametros.get('inst') || parametros.get('instituicao') || '';
  if (campo.selectedIndex < 0) campo.value = '';
  mostrar(campo.value);
  abrirAlvo();
})();
