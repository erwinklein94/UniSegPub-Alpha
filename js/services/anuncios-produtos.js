/* Publicidade do próprio catálogo: sem comissão privada e sem produtos pausados.
   A escolha dos itens fica em produtos-relevancia.js, conforme a instituição da página. */
(function(root){
  'use strict';
  const relevancia=()=>root.UNISEGPUB_RELEVANCIA;
  function selecionar(catalogo,inst,permitido,limite=3,extra={}){
    return relevancia()?relevancia().selecionar(catalogo,{inst,limite,permitido,...extra}):[];
  }
  /* Reparte os produtos de um guia sem repetir na vitrine. O mais indicado fica na chamada do topo, no cartão com os
     detalhes e na barra do celular, que some quando há oferta na tela. Página de assunto (`tema`) não tem esse cartão:
     o produto do topo não volta. As outras chamadas recebem material de estudo que não está em mais nenhum ponto, e o
     que o texto já cita (`citados`, pelo código do link) também fica fora. */
  function repartir(catalogo,{inst='',permitido=()=>true,limite=3,topo=false,chamadas=0,citados=[],servico='',...opcoes}={}){
    const R=relevancia(),pegar=(quantos,fora,extra=opcoes)=>selecionar(catalogo,inst,permitido,quantos,{...extra,fora});
    const noTexto=Object.values(catalogo).filter(Array.isArray).flat().filter(p=>citados.includes(R.codigo(p.href))).map(p=>p.href);
    const soNoTopo=topo&&opcoes.tema?1:0,escolhidos=pegar(limite+soNoTopo,noTexto),usados=[...noTexto,...escolhidos.map(p=>p.href)];
    const nota=p=>{
      const c=R.classificar(p),estudo=['curso','apostila','livro'].includes(R.tipo(p,p.categoria));
      return !estudo||!(c.geral||c.instituicoes.includes(inst))?0:/concurso/.test(R.normalizar(p.titulo))?2:1;
    };
    const complementos=chamadas?pegar(8,usados).map((p,i)=>({p,i})).sort((a,b)=>nota(b.p)-nota(a.p)||a.i-b.i).slice(0,chamadas).map(x=>x.p):[];
    return{principal:escolhidos[0],cartoes:escolhidos.slice(soNoTopo),complementos,rotina:servico?pegar(3,[...usados,...complementos.map(p=>p.href)],{tema:servico}):[]};
  }
  root.UNISEGPUB_ANUNCIOS=Object.freeze({selecionar,repartir});
  if(!root.document)return;
  const doc=root.document,permitido=href=>Boolean(root.UNISEGPUB_LINKS_PRODUTOS?.permitido(href));
  const raiz=/\/artigos\//.test(root.location.pathname)?'../':'';
  const apresentar=p=>relevancia().apresentar(p,p.categoria);
  let assinatura='';
  function criar(tag,classe,texto){const el=doc.createElement(tag);if(classe)el.className=classe;if(texto)el.textContent=texto;return el;}
  function linkAfiliado(p,classe,texto){const a=criar('a',classe,texto);a.href=p.href;a.target='_blank';a.rel='sponsored noopener noreferrer';return a;}
  function lista(itens,classe){const ul=criar('ul',classe);ul.append(...itens.map(t=>criar('li','',t)));return ul;}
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
  /* No teste físico, vale mais o que o edital da instituição pediu do que o texto genérico da loja. */
  function textoItem(p,v,secao){
    return (['treino','corrida'].includes(v.tipo)&&secao?.dataset.treinoTexto)||v.motivo||p.descricao||'';
  }
  /* Indicação principal: por que serve, o que vem no curso e o que conferir antes de pagar. */
  function principal(p,secao){
    const v=apresentar(p),card=criar('article','oferta-card oferta-card--principal'),corpo=criar('div','oferta-corpo');
    const daCasa=relevancia().classificar(p).instituicoes.includes(secao.dataset.inst);
    corpo.append(criar('small','',`${daCasa?`Indicação para ${secao.dataset.sigla||'esta carreira'}`:'Serve para qualquer edital'} · ${v.rotulo}`),
      criar('h3','oferta-titulo',v.titulo),criar('p','oferta-motivo',textoItem(p,v,secao)));
    if(v.fatos.length)corpo.append(lista(v.fatos,'oferta-fatos'));
    if(v.cuidado){const aviso=criar('p','oferta-cuidado');aviso.append(criar('strong','','Antes de comprar: '),v.cuidado);corpo.append(aviso);}
    const link=linkAfiliado(p,'oferta-botao',v.cta+(/^(Shopee|loja parceira)$/.test(v.loja)?'':` na ${v.loja}`));
    link.setAttribute('aria-label',`${link.textContent}: ${v.titulo}`);
    card.append(foto(p,180),corpo,link);return card;
  }
  function cartao(p,secao){
    const v=apresentar(p),card=linkAfiliado(p,'oferta-card'),corpo=criar('span','oferta-corpo'),texto=textoItem(p,v,secao);
    corpo.append(criar('small','',`${v.rotulo} · ${v.loja}`),criar('strong','',v.titulo));
    if(texto)corpo.append(criar('span','oferta-texto',texto));
    if(v.fatos.length)corpo.append(criar('span','oferta-mini',v.fatos.slice(0,2).join(' · ')));
    if(v.alerta)corpo.append(criar('span','oferta-cuidado',v.alerta));
    card.append(foto(p,112),corpo,criar('span','oferta-botao',v.cta));return card;
  }
  function ofertas(secao,produtos,comPrincipal){
    secao.querySelector('[data-ofertas-grade]').replaceChildren(...produtos.map((p,i)=>comPrincipal&&i===0?principal(p,secao):cartao(p,secao)));
    secao.classList.toggle('ofertas--com-itens',produtos.length>0);
  }
  /* Uma linha com um produto no ponto do texto em que se fala da prova. */
  function linha(alvo,p){
    if(!p)return alvo.replaceChildren();
    const v=apresentar(p),texto=criar('span'),dito=[v.chamada,v.fatos[0]].filter(Boolean).join(', com ');
    texto.append(criar('strong','',v.titulo),dito?`: ${dito.charAt(0).toLowerCase()+dito.slice(1)}. `:'. ',linkAfiliado(p,'',`${v.cta} →`));
    alvo.replaceChildren(criar('small','','Publicidade · link de afiliado'),texto);
  }
  /* Produto citado no texto pelo código do link. Pausado ou retirado do painel, sobra só o texto. */
  function referencias(catalogo){
    const ativos=new Map(Object.values(catalogo).filter(Array.isArray).flat().filter(p=>p.ativo!==false&&permitido(p.href)).map(p=>[relevancia().codigo(p.href),p]));
    doc.querySelectorAll('[data-produto-ref]').forEach(el=>{
      const p=ativos.get(el.dataset.produtoRef.toLowerCase()),fileira=el.closest('[data-linha-produto]');
      el.dataset.rotulo??=el.textContent;
      if(fileira)fileira.hidden=!p;
      if(!p)return el.replaceChildren(el.dataset.rotulo);
      el.replaceChildren(linkAfiliado(p,'produto-ref',el.dataset.rotulo));
      if(!fileira)el.append(criar('small','',' (link de afiliado)'));
    });
  }
  /* Barra discreta no celular. Some perto das ofertas, com o aviso de cookies aberto, com o anúncio
     fixo do Google na tela e pelo resto da visita quando a pessoa fecha. */
  let desligarBarra=null;
  function barra(p){
    desligarBarra?.();
    const inicio=doc.querySelector('.guia-resumo'),estreita=root.matchMedia?.('(max-width:860px)').matches;
    if(!p||!inicio||!estreita||!root.IntersectionObserver)return;
    try{if(root.sessionStorage.getItem('usp_oferta_fixa')==='fechada')return;}catch{ /* Sem armazenamento: mostra. */ }
    const v=apresentar(p),faixa=criar('aside','oferta-fixa'),texto=criar('div'),link=linkAfiliado(p,'oferta-fixa__link',v.tipo==='curso'?'Ver curso':'Ver preço'),fechar=criar('button','oferta-fixa__fechar','×');
    faixa.hidden=true;faixa.setAttribute('aria-label','Publicidade de produto afiliado');
    texto.append(criar('small','',`Publicidade · ${v.loja}`),criar('strong','',v.chamada||v.titulo));
    link.setAttribute('aria-label',`${link.textContent}: ${v.titulo}`);
    fechar.type='button';fechar.setAttribute('aria-label','Fechar publicidade');
    faixa.append(texto,link,fechar);doc.body.append(faixa);
    let passou=false,pedido=0;const naTela=new Set();
    const atualizar=()=>{pedido=0;faixa.hidden=!passou||naTela.size>0||Boolean(doc.querySelector('.usp-consent,ins[data-anchor-status="displayed"]'));};
    const agendar=()=>{pedido=pedido||root.requestAnimationFrame(atualizar);};
    const olho=new root.IntersectionObserver(entradas=>{
      entradas.forEach(e=>{if(e.target===inicio)passou=!e.isIntersecting&&e.boundingClientRect.bottom<=0;else naTela[e.isIntersecting?'add':'delete'](e.target);});agendar();
    });
    [inicio,...doc.querySelectorAll('[data-ofertas],[data-ofertas-servico],[data-oferta-linha],[data-linha-produto],.inst-footer')].forEach(el=>olho.observe(el));
    root.addEventListener('scroll',agendar,{passive:true});root.addEventListener('usp:consent-change',agendar);
    desligarBarra=()=>{olho.disconnect();root.removeEventListener('scroll',agendar);root.removeEventListener('usp:consent-change',agendar);root.cancelAnimationFrame(pedido);faixa.remove();desligarBarra=null;};
    fechar.addEventListener('click',()=>{try{root.sessionStorage.setItem('usp_oferta_fixa','fechada');}catch{ /* Fecha só nesta página. */ }desligarBarra();});
  }
  function vitrineInicio(grid,produtos){
    if(!produtos.length)return;
    grid.replaceChildren(...produtos.map(p=>{
      const v=apresentar(p),card=criar('article','usp-product'),link=linkAfiliado(p),quadro=criar('div','usp-product__image');
      quadro.append(foto(p,260));
      link.append(quadro,criar('h3','',v.titulo),criar('small','',`${v.rotulo} · ${v.loja}`),criar('strong','',v.cta+' →'));
      card.append(link);return card;
    }));
  }
  function faixas(main,produtos){
    doc.querySelectorAll('[data-anuncios-catalogo]').forEach(e=>e.remove());
    const alvos=[...main.children].filter(e=>e.tagName==='SECTION'&&!e.hidden);
    // Página de ferramenta marca o lugar e recebe uma faixa só, para a oferta não empurrar os campos.
    const marcado=main.querySelector('[data-lugar-oferta]');
    (marcado?produtos.slice(0,1):produtos).forEach((p,i)=>{
      const v=apresentar(p);
      const faixa=criar('aside','usp-anuncio');faixa.dataset.anunciosCatalogo='true';faixa.setAttribute('aria-label','Publicidade de produto afiliado');
      const conteudo=criar('div');
      conteudo.append(criar('small','','PUBLICIDADE · LINK DE AFILIADO'),criar('h2','',v.titulo),
        criar('p','',v.motivo||p.descricao||'Confira este produto e as condições na loja.'));
      if(v.fatos.length)conteudo.append(lista(v.fatos.slice(0,3),'usp-anuncio__fatos'));
      if(v.alerta)conteudo.append(criar('p','usp-anuncio__alerta',v.alerta));
      conteudo.append(criar('small','',`${v.rotulo}. Compra feita na ${v.loja}; podemos receber comissão, sem custo a mais para você.`));
      const link=linkAfiliado(p,'usp-anuncio__link',v.cta);link.setAttribute('aria-label',`${v.cta}: ${v.titulo}`);
      if(root.UNISEGPUB_CAMPANHAS)link.href=root.UNISEGPUB_CAMPANHAS.campanha(link.href,root.location.pathname,'out'+(i+1));
      faixa.append(foto(p,100),conteudo,link);
      const alvo=marcado||alvos[Math.min(1+i*2,alvos.length-1)];
      if(alvo)alvo.insertAdjacentElement('afterend',faixa);else main.append(faixa);
    });
  }
  const mudou=itens=>{const nova=JSON.stringify(itens),igual=nova===assinatura;assinatura=nova;return!igual;};
  function renderizar(){
    const main=doc.querySelector('main'),base=root.UNISEGPUB_PRODUTOS;if(!main||!base||!relevancia())return;
    const secao=doc.querySelector('[data-ofertas]'),servico=doc.querySelector('[data-ofertas-servico]'),inicio=doc.querySelector('.usp-product-grid'),inst=instituicaoAtual();
    if(secao){
      const topo=doc.querySelector('.oferta-linha--topo'),outras=[...doc.querySelectorAll('[data-oferta-linha]:not(.oferta-linha--topo)')],citados=[...doc.querySelectorAll('[data-produto-ref]')].map(el=>el.dataset.produtoRef.toLowerCase());
      const{principal,cartoes,complementos,rotina}=repartir(base,{inst,permitido,citados,topo:Boolean(topo),chamadas:outras.length,limite:Number(secao.dataset.limite)||3,
        treino:secao.dataset.treino,tema:secao.dataset.tema,servico:servico?.dataset.ofertasServico});
      if(!mudou([principal,cartoes,complementos,rotina]))return;
      referencias(base);
      ofertas(secao,cartoes,!secao.dataset.tema);
      if(servico){ofertas(servico,rotina,false);servico.hidden=!rotina.length;}
      if(topo)linha(topo,principal);
      outras.forEach((el,i)=>linha(el,complementos[i]));
      if(principal)barra(principal);
      return;
    }
    const produtos=selecionar(base,inst,permitido,inicio?5:3);if(!mudou(produtos))return;
    referencias(base);
    if(!inicio)return faixas(main,produtos);
    // Início: o mais indicado abre a página, e cada cartão da vitrine e a segunda faixa mostram outro produto.
    vitrineInicio(inicio,produtos.slice(1,4));
    faixas(main,[produtos[0],produtos[4]].filter(Boolean));
  }
  doc.addEventListener('dados-portal:pronto',renderizar);
  doc.addEventListener('change',evento=>{if(evento.isTrusted&&evento.target.matches?.('select[id*="instituicao"]')){escolhida=evento.target.value;renderizar();}});
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',renderizar,{once:true});else renderizar();
})(typeof window==='undefined'?globalThis:window);
