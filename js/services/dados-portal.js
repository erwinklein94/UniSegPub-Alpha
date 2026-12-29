/* Dados do portal — carrega os conjuntos de dados (antes embutidos em js/data/*.js)
   da tabela datasets do Supabase, com cache local de 6 horas.
   Páginas que usam poucos conjuntos os declaram na própria tag, para não baixar o resto:
     <script defer src="js/services/dados-portal.js" data-chaves="UNISEGPUB_PRODUTOS"></script>
   Com cache válido, só confere as versões (updated_at) e baixa o que mudou no painel.
   Define cada chave como global (window[chave]) e sinaliza:
   - promessa: window.DADOS_PORTAL_PROMESSA (módulos que escrevem nos dados devem aguardá-la)
   - evento:   dados-portal:pronto (módulos com render inicial devem reagir) */
(function () {
  'use strict';

  var SUPABASE_URL = 'https://luggjibketdxztvsgzgo.supabase.co';
  var SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_onaOo8uMyySc3KWf6D6Jfg_OMT6wqcX';
  var CHAVES = ((document.currentScript && document.currentScript.getAttribute('data-chaves')) || '')
    .split(',').map(function (chave) { return chave.trim(); }).filter(Boolean).sort();
  var CACHE_KEY = 'usp_datasets_luggjibketdxztvsgzgo_v3' + (CHAVES.length ? ':' + CHAVES.join(',') : '');
  var CACHE_TTL = 6 * 60 * 60 * 1000;

  function aplicar(mapa) {
    Object.keys(mapa).forEach(function (chave) { window[chave] = mapa[chave]; });
    // Entram os produtos incluídos pela revisão e saem os repetidos (js/services/produtos-disponibilidade.js).
    var links = window.UNISEGPUB_LINKS_PRODUTOS;
    if (mapa.UNISEGPUB_PRODUTOS && links && links.prepararVitrine) window.UNISEGPUB_PRODUTOS = links.prepararVitrine(mapa.UNISEGPUB_PRODUTOS);
    window.DADOS_PORTAL_PRONTO = true;
    document.dispatchEvent(new CustomEvent('dados-portal:pronto'));
  }

  function lerCache() {
    try {
      var cache = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (!cache || !cache.mapa || !cache.versoes || !cache.expira || Date.now() > cache.expira) return null;
      return cache;
    } catch (erro) { return null; }
  }

  function gravarCache(cache) {
    try {
      localStorage.removeItem('usp_datasets_luggjibketdxztvsgzgo_v2'); // formato anterior
      localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
    } catch (erro) { /* quota cheia: segue sem cache */ }
  }

  async function consultar(colunas, chaves) {
    var filtro = chaves.length ? '&chave=in.(' + chaves.map(encodeURIComponent).join(',') + ')' : '';
    var resposta = await fetch(SUPABASE_URL + '/rest/v1/datasets?select=' + colunas + filtro + '&limit=300', {
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: 'Bearer ' + SUPABASE_PUBLISHABLE_KEY,
        Accept: 'application/json'
      }
    });
    if (!resposta.ok) throw new Error('HTTP ' + resposta.status);
    var linhas = await resposta.json();
    linhas = (Array.isArray(linhas) ? linhas : []).filter(function (linha) { return linha && linha.chave; });
    if (!linhas.length) throw new Error('datasets vazios');
    return linhas;
  }

  async function buscar() {
    var cache = lerCache();
    if (cache) aplicar(cache.mapa);

    try {
      var desatualizadas = CHAVES;
      if (cache) {
        // Os módulos alteram os objetos já aplicados: relê o cache para partir dos dados originais.
        cache = lerCache() || { expira: 0, versoes: {}, mapa: {} };
        desatualizadas = (await consultar('chave,updated_at', CHAVES))
          .filter(function (linha) { return cache.versoes[linha.chave] !== linha.updated_at; })
          .map(function (linha) { return linha.chave; });
        if (!desatualizadas.length) return;
      }
      var novo = cache || { expira: Date.now() + CACHE_TTL, versoes: {}, mapa: {} };
      (await consultar('chave,conteudo,updated_at', desatualizadas)).forEach(function (linha) {
        novo.mapa[linha.chave] = linha.conteudo;
        novo.versoes[linha.chave] = linha.updated_at;
      });
      gravarCache(novo);
      aplicar(novo.mapa);
    } catch (erro) {
      console.warn('Dados do portal indisponíveis no momento.', erro);
      document.dispatchEvent(new CustomEvent('dados-portal:erro'));
    }
  }

  window.DADOS_PORTAL_PROMESSA = buscar();
})();
