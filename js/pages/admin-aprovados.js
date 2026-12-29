import { etiquetaDeEspera, instrucao, lerLista, linkAfiliado, montarRegistro } from './admin-aprovados-modelo.js?v=20261228aprovados1';
import { diaSP } from './admin-analytics.js?v=20261228painel1';
import { chaveSimulacao, dinheiro, ganho, legendaGanho } from './admin-produtos-modelo.js?v=20261228painel1';

/* Seção "Cursos novos que você aprovou": mostra o ganho de cada um, entrega a instrução para o Claude do Chrome e
   grava de uma vez a lista que ele devolve. O curso sai daqui quando tem link e ganho. `salvar` grava um curso;
   `recarregar` lê tudo de novo. */
export function montarAprovados({ editar, salvar, recarregar, editorAberto }) {
  const $ = id => document.getElementById(id);
  const criar = (tag, texto = '', classe = '') => { const e = document.createElement(tag); e.textContent = texto; e.className = classe; return e; };
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  let aprovados = [], pendentes = [], prontos = [];
  const estado = texto => { $('aprovados-estado').textContent = texto; };
  function abrirFora(texto, href, titulo) {
    const a = criar('a', texto + '\u00a0↗'); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.setAttribute('aria-label', `${texto}: ${titulo}`); return a;
  }

  /* Depois de "Conferir lista", o curso que veio nela já mostra os valores novos, antes de salvar. */
  function linha(item) {
    const { curso, produto: p } = item, registro = prontos.find(x => x.item === item)?.registro, c = registro?.comissao || item.comissao;
    const li = criar('li', '', registro ? 'conferido' : ''), foto = document.createElement('img'), valor = ganho(c);
    Object.assign(foto, { src: p.imagem?.src || '', alt: '', width: 52, height: 52, loading: 'lazy' });
    const nome = criar('div', '', 'produto-nome'), sobre = criar('small', curso ? curso.produtor + ' · ' : '');
    sobre.append(abrirFora('Ver na Hotmart', curso?.pagina || p.href, p.titulo)); if (registro?.entraNoSite) sobre.append(' · ', abrirFora('Testar o seu link', registro.produto.href, p.titulo));
    nome.append(criar('strong', p.titulo), sobre);
    const etiqueta = registro?.entraNoSite ? ['Entra no site ao salvar', 'bom'] : !item.semLink ? ['Já tem o seu link', 'bom'] : etiquetaDeEspera(c?.observacoes);
    if (etiqueta) nome.append(criar('span', etiqueta[0], 'etiqueta ' + etiqueta[1]));
    const quanto = criar('div', '', 'aprovado-ganho');
    quanto.append(criar('strong', valor == null ? 'A confirmar' : legendaGanho(c)), criar('small', valor == null ? 'ganho por venda' : c.preco ? `por venda de ${dinheiro(c.preco)}` : 'por venda'));
    const acao = item.semLink ? 'Pôr o link' : 'Anotar ganho', botao = criar('button', acao, 'btn-suave');
    botao.type = 'button'; botao.dataset.chave = chaveSimulacao(item); botao.setAttribute('aria-label', `${acao}: ${p.titulo}`); botao.onclick = () => editar(item);
    li.append(foto, nome, quanto, botao);
    return li;
  }
  /* Sem afiliação aberta não há o que a pessoa fazer agora: o curso não conta como pendente nem volta à instrução.
     A lista colada pode mudar isso antes mesmo de salvar. */
  function semAfiliacao(item) {
    const registro = prontos.find(x => x.item === item)?.registro;
    return Boolean(item.semLink && !registro?.entraNoSite && etiquetaDeEspera((registro?.comissao || item.comissao)?.observacoes)?.[1] === 'atencao');
  }
  function mostrarLista() {
    const fechados = pendentes.filter(semAfiliacao);
    $('aprovados-lista').replaceChildren(...pendentes.filter(i => !fechados.includes(i)).map(linha));
    $('aprovados-fechados-lista').replaceChildren(...fechados.map(linha));
    $('aprovados-fechados').hidden = !fechados.length;
    $('aprovados-fechados-titulo').textContent = plural(fechados.length, 'curso sem afiliação aberta', 'cursos sem afiliação aberta');
    if (fechados.some(i => prontos.some(x => x.item === i))) $('aprovados-fechados').open = true;
  }
  const paraPedir = () => pendentes.filter(i => i.curso && !semAfiliacao(i)).map(i => i.curso);
  function renderizar(itens, todosOsAprovados) {
    pendentes = itens; aprovados = todosOsAprovados; prontos = []; $('aprovados-salvar').hidden = true;
    const esperando = pendentes.filter(i => !semAfiliacao(i)), semLink = esperando.filter(i => i.semLink).length, semGanho = esperando.filter(i => ganho(i.comissao) == null).length;
    $('aprovados-secao').hidden = !pendentes.length;
    $('aprovados-resumo').textContent = !esperando.length ? 'Nenhum curso espera por você agora.' : `Falta ${[semLink && `o seu link de afiliado em ${semLink}`, semGanho && `o ganho por venda em ${semGanho}`].filter(Boolean).join(' e ')}. O curso entra no site com o link, e o ganho só você vê.`;
    $('aprovados-passos').hidden = !paraPedir().length; $('aprovados-instrucao').value = instrucao(paraPedir());
    mostrarLista();
  }

  function conferir() {
    const { lidos, avisos } = lerLista($('aprovados-texto').value, aprovados), hoje = diaSP(), naLista = pendentes.filter(i => i.curso && lidos.has(i.curso.codigo));
    prontos = naLista.map(item => ({ item, registro: montarRegistro(item, lidos.get(item.curso.codigo), hoje) })).filter(p => p.registro);
    for (const { curso, produto, semLink } of naLista) { const { link } = lidos.get(curso.codigo); if (!semLink && link && link !== linkAfiliado(produto.href)) avisos.push(`${curso.titulo}: já está no site com outro link, que não foi trocado.`); }
    const iguais = lidos.size - prontos.length, novos = prontos.filter(p => p.registro.entraNoSite).length, noSite = prontos.filter(p => !p.item.semLink).length, guardados = prontos.length - novos - noSite;
    if (iguais) avisos.push(`${plural(iguais, 'curso da lista não tem nada de novo e fica', 'cursos da lista não têm nada de novo e ficam')} como está.`);
    $('aprovados-avisos').replaceChildren(...avisos.map(a => criar('li', a)));
    $('aprovados-salvar').hidden = !prontos.length; $('aprovados-salvar').textContent = `Salvar ${plural(prontos.length, 'curso', 'cursos')}`;
    mostrarLista();
    estado(!prontos.length ? 'Não achei nada novo nesse texto. Cole a lista com o número de cada curso.'
      : `Confira os valores na lista de cursos. Nada foi salvo ainda. ${[novos && `Entram no site: ${novos}.`, noSite && `Já no site, recebem o ganho: ${noSite}.`, guardados && `Continuam esperando o link: ${guardados}.`].filter(Boolean).join(' ')}`);
  }
  async function salvarTudo() {
    if (editorAberto()) return estado('Feche o editor do produto antes de salvar a lista.');
    const lote = prontos; let feitos = 0, erro = '';
    $('aprovados-salvar').disabled = $('aprovados-conferir').disabled = true;
    try {
      for (const { item, registro } of lote) { estado(`Salvando ${feitos + 1} de ${lote.length}…`); await salvar(item, registro); feitos++; }
      $('aprovados-texto').value = ''; $('aprovados-avisos').replaceChildren();
    } catch (e) { erro = `Parei em “${lote[feitos].item.curso.titulo}”: ${e.message} ${feitos ? `Antes dele, ${plural(feitos, 'curso foi salvo', 'cursos foram salvos')}.` : 'Nada foi salvo.'} Clique em “Conferir lista” para tentar de novo.`; }
    finally { $('aprovados-salvar').disabled = $('aprovados-conferir').disabled = false; }
    const texto = erro || `${plural(lote.length, 'curso salvo', 'cursos salvos')}. Os que têm link aparecem no site quando a página for aberta de novo.`;
    await recarregar(texto, Boolean(erro)); estado(texto);
  }

  $('aprovados-copiar').onclick = async () => {
    const campo = $('aprovados-instrucao');
    try { await navigator.clipboard.writeText(campo.value); estado('Instrução copiada. Agora cole no Claude do Chrome.'); }
    catch { $('aprovados-ver').open = true; campo.focus(); campo.select(); estado('Não consegui copiar sozinho. O texto está selecionado: copie com Ctrl+C.'); }
  };
  $('aprovados-conferir').onclick = conferir; $('aprovados-salvar').onclick = salvarTudo;
  return { renderizar, limpar() { pendentes = []; aprovados = []; prontos = []; estado(''); $('aprovados-texto').value = ''; $('aprovados-avisos').replaceChildren(); $('aprovados-lista').replaceChildren(); $('aprovados-fechados-lista').replaceChildren(); $('aprovados-secao').hidden = true; } };
}
