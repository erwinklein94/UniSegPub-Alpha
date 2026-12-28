/* Publicidade do próprio catálogo: sem comissão privada e sem produtos pausados.
   A escolha dos itens fica em produtos-relevancia.js, conforme a instituição da página. */
(function(root){
  'use strict';
  const relevancia=()=>root.UNISEGPUB_RELEVANCIA;
  function selecionar(catalogo,inst,permitido,limite=3){
    return relevancia()?relevancia().selecionar(catalogo,{inst,limite,permitido}):[];
  }
  root.UNISEGPUB_ANUNCIOS=Object.freeze({selecionar});
  if(!root.document)return;
  const doc=root.document,permitido=href=>Boolean(root.UNISEGPUB_LINKS_PRODUTOS?.permitido(href));
  const raiz=/\/artigos\//.test(root.location.pathname)?'../':'';
  let assinatura='';
  function criar(tag,classe,texto){const el=doc.createElement(tag);if(classe)el.className=classe;if(texto)el.textContent=texto;return el;}
  function linkAfiliado(p,classe){const a=criar('a',classe);a.href=p.href;a.target='_blank';a.rel='sponsored noopener noreferrer';return a;}
  function foto(p,tamanho){
    const img=criar('img');img.src=/^https?:|^\//.test(p.imagem.src)?p.imagem.src:raiz+p.imagem.src;img.alt='';
    img.width=tamanho;img.height=tamanho;img.loading='lazy';img.decoding='async';
    img.addEventListener('error',()=>{img.parentElement?.classList.add('sem-foto');img.remove();},{once:true});return img;
  }
  /* Instituição do guia, do endereço (?inst=) ou escolhida pela pessoa. A que já vem
     marcada no seletor não conta: em Remuneração, todos veriam oferta da PMESP. */
  let escolhida=null;
  function instituicaoAtual(){
    const guia=doc.querySelector('[data-ofertas]');if(guia)return guia.dataset.inst||'';
    const valor=escolhida??new URLSearchParams(root.location.search).get('inst')??'';
    return /^[a-z]{2,8}$/i.test(valor)?valor.toLowerCase():'';
  }
  function ofertas(grade,produtos){
    grade.replaceChildren(...produtos.map(p=>{
      const v=relevancia().apresentar(p,p.categoria),card=linkAfiliado(p,'oferta-card'),corpo=criar('span','oferta-corpo');
      corpo.append(criar('small','',`${v.rotulo} · ${v.loja}`),criar('strong','',v.titulo));
      if(p.descricao)corpo.append(criar('span','oferta-texto',p.descricao));
      card.append(foto(p,112),corpo,criar('span','oferta-botao',v.cta));return card;
    }));
    grade.closest('[data-ofertas]').classList.toggle('ofertas--com-itens',produtos.length>0);
  }
  function vitrineInicio(grid,produtos){
    if(!produtos.length)return;
    grid.replaceChildren(...produtos.map(p=>{
      const v=relevancia().apresentar(p,p.categoria),card=criar('article','usp-product'),link=linkAfiliado(p),quadro=criar('div','usp-product__image');
      quadro.append(foto(p,260));
      link.append(quadro,criar('h3','',v.titulo),criar('small','',`${v.rotulo} · ${v.loja}`),criar('strong','',v.cta+' →'));
      card.append(link);return card;
    }));
  }
  function faixas(main,produtos){
    doc.querySelectorAll('[data-anuncios-catalogo]').forEach(e=>e.remove());
    const alvos=[...main.children].filter(e=>e.tagName==='SECTION'&&!e.hidden);
    produtos.forEach((p,i)=>{
      const v=relevancia().apresentar(p,p.categoria);
      const faixa=criar('aside','usp-anuncio');faixa.dataset.anunciosCatalogo='true';faixa.setAttribute('aria-label','Publicidade de produto afiliado');
      const conteudo=criar('div');
      conteudo.append(criar('small','','PUBLICIDADE · LINK DE AFILIADO'),criar('h2','',v.titulo),
        criar('p','',p.descricao||'Confira este produto e as condições na loja.'),
        criar('small','',`${v.rotulo}. Compra feita na ${v.loja}; podemos receber comissão, sem custo a mais para você.`));
      const link=linkAfiliado(p,'usp-anuncio__link');link.textContent=v.cta;link.setAttribute('aria-label',`${v.cta}: ${v.titulo}`);
      if(root.UNISEGPUB_CAMPANHAS)link.href=root.UNISEGPUB_CAMPANHAS.campanha(link.href,root.location.pathname,'out'+(i+1));
      faixa.append(foto(p,100),conteudo,link);
      const alvo=alvos[Math.min(1+i*2,alvos.length-1)];
      if(alvo)alvo.insertAdjacentElement('afterend',faixa);else main.append(faixa);
    });
  }
  function renderizar(){
    const main=doc.querySelector('main'),base=root.UNISEGPUB_PRODUTOS;if(!main||!base||!relevancia())return;
    const grade=doc.querySelector('[data-ofertas-grade]'),inicio=doc.querySelector('.usp-product-grid'),inst=instituicaoAtual();
    const produtos=selecionar(base,inst,permitido,inicio?4:3);
    const nova=JSON.stringify(produtos);if(nova===assinatura)return;assinatura=nova;
    if(grade)return ofertas(grade,produtos);
    if(!inicio)return faixas(main,produtos);
    // Início: o item mais indicado abre a página; a vitrine do fim repete a seleção completa.
    vitrineInicio(inicio,produtos.slice(0,3));
    faixas(main,[produtos[0],produtos[3]].filter(Boolean));
  }
  doc.addEventListener('dados-portal:pronto',renderizar);
  doc.addEventListener('change',evento=>{if(evento.isTrusted&&evento.target.matches?.('select[id*="instituicao"]')){escolhida=evento.target.value;renderizar();}});
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',renderizar,{once:true});else renderizar();
})(typeof window==='undefined'?globalThis:window);
