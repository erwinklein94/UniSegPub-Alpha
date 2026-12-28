// Execução em lote das pesquisas pagas: uma falha não descarta o que já foi salvo.

// Chave inválida ou crédito esgotado: insistir nas próximas só repetiria o mesmo erro.
export function erroOpenAI(id, status, corpo) {
  const erro = new Error(`Erro OpenAI para ${id}: HTTP ${status} - ${corpo}`);
  erro.interromperLote = [401, 403].includes(status) || /insufficient_quota/.test(corpo);
  return erro;
}

// Menos pesquisadas primeiro (nunca pesquisadas no topo); depois, menor score.
export function ordenarParaPesquisa(avaliadas) {
  return [...avaliadas].sort((a, b) => String(a.ultimaPesquisa || '').localeCompare(String(b.ultimaPesquisa || ''))
    || a.avaliacao.score - b.avaliacao.score || a.item.id.localeCompare(b.item.id));
}

// Processa todos os itens e devolve as falhas; o processo termina com erro se houver alguma.
export async function executarLote(selecionadas, processar, pausar) {
  const falhas = [];
  for (let i = 0; i < selecionadas.length; i++) {
    try {
      await processar(selecionadas[i]);
    } catch (erro) {
      falhas.push({ id: selecionadas[i].item.id, erro });
      console.error(`❌ ${selecionadas[i].item.id}: ${erro.message}`);
      if (erro.interromperLote) { console.error('Lote interrompido: o mesmo erro atingiria as próximas instituições.'); break; }
    }
    if (i < selecionadas.length - 1) await pausar();
  }
  if (falhas.length) {
    console.error(`\nCom falha: ${falhas.map(f => f.id).join(', ')}. As demais pesquisas concluídas foram salvas.`);
    process.exitCode = 1;
  }
  return falhas;
}
