/* Fatos lidos diretamente nos editais oficiais, usados nos guias de salário e nas páginas de concurso.
   A chave é o id da instituição. Cada valor do teste físico é [homens, mulheres].
   Saiu edital novo? Corrija aqui, atualize CONFERIDO e rode os geradores (ver docs/SEO.md). */
export const CONFERIDO = '2026-12-28';
const CEB = 'https://cdn.cebraspe.org.br/concursos/', FGV = 'https://conhecimento.fgv.br/sites/default/files/concursos/';
const CADA = 'É preciso atingir o mínimo de cada teste.';
const itens = (basicos, especificos) => `${basicos} itens básicos e ${especificos} específicos. Cada erro desconta 1 ponto.`;
const MINIMO_CEB = '10 pontos nos básicos, 21 nos específicos e 36 no total';
export const EDITAIS = {
  pf: { sigla: 'PF', cargo: 'Agente, Escrivão e Papiloscopista', ano: '2025', nome: 'Edital nº 1 – PF – Policial/2025', url: CEB + 'pf_25/arquivos/208B2F9CD7C49B6E7FF2FB6F027B9D7D7904F50E049EF749BD4C2DEA8ED30B3D.pdf',
    taf: { barra: ['5 repetições', '15 segundos'], corrida: ['2.300 m em 12 min', '1.800 m em 12 min'], natacao: ['50 m em 56 s', '50 m em 64 s'], outros: [['Impulsão horizontal', '2,05 m', '1,56 m']], regra: CADA },
    prova: { banca: 'Cebraspe', questoes: '120 itens', tipo: 'Certo ou errado', texto: 'Redação de até 30 linhas', minimo: '6, 3 e 2 pontos nos blocos I, II e III, e 48 no total', detalhe: 'Blocos de 60, 36 e 24 itens. Cada erro desconta 1 ponto.', desconta: true } },
  prf: { sigla: 'PRF', cargo: 'Policial Rodoviário Federal', ano: '2021', nome: 'Edital nº 1 – PRF/2021', url: CEB + 'PRF_21/arquivos/ED_1_PRF_2021_ABERTURA.PDF',
    taf: { barra: ['3 repetições', '10 segundos'], abdominal: ['35', '28'], corrida: ['2.301 m em 12 min', '2.001 m em 12 min'], outros: [['Impulsão horizontal', '2,01 m', '1,61 m'], ['Vai e vem (shuttle run)', 'menos de 14 s', 'menos de 16 s']],
      regra: 'O mínimo de cada teste vale 2 pontos, mas a média tem de chegar a 3. Fazer só o mínimo em todos reprova.' },
    prova: { banca: 'Cebraspe', questoes: '120 itens', tipo: 'Certo ou errado', texto: 'Redação de até 30 linhas', minimo: '15, 10 e 10 pontos nos blocos I, II e III, e 50 no total', detalhe: 'Blocos de 55, 30 e 35 itens. Cada erro desconta 1 ponto.', desconta: true } },
  pcdf: { sigla: 'PCDF', cargo: 'Agente de Polícia', ano: '2020', nome: 'Edital nº 1/2020 – PCDF – Agente', url: CEB + 'PC_DF_20_AGENTE/arquivos/ED_1_2020_PCDF_AGENTE_20_ABERTURA.PDF',
    taf: { barra: ['3 repetições', '10 segundos'], abdominal: ['31', '26'], corrida: ['2.350 m em 12 min', '2.021 m em 12 min'], outros: [['Meio sugado', '20', '16'], ['Vai e vem (shuttle run)', '12 s', '15 s']],
      regra: 'O mínimo de cada teste vale 50 pontos, mas a soma tem de chegar a 60%. Fazer só o mínimo em todos reprova.' },
    prova: { banca: 'Cebraspe', questoes: '120 itens', tipo: 'Certo ou errado', texto: 'Redação de até 30 linhas', minimo: MINIMO_CEB, detalhe: itens(50, 70), desconta: true } },
  pmdf: { sigla: 'PMDF', cargo: 'Oficial (CFO)', ano: '2025', nome: 'Edital nº 03/2025 – DGP/PMDF', url: CEB + 'pm_df_25_cfo/arquivos/ED_03.2025_PMDF_CFO_25_ABERTURA_ATUALIZADO_RET_20.PDF',
    taf: { barra: ['6 repetições', '15 segundos'], abdominal: ['35', '28'], corrida: ['2.400 m em 12 min', '2.200 m em 12 min'], natacao: ['50 m em 1 min', '50 m em 1min10s'], regra: CADA },
    prova: { banca: 'Cebraspe', questoes: '80 questões', tipo: 'Múltipla escolha', texto: 'Redação', minimo: '40 de 80', detalhe: '40 questões gerais e 40 específicas.' } },
  pmesp: { sigla: 'PMESP', cargo: 'Soldado', ano: '2024/2025', nome: 'Edital DP-3/321/24', url: FGV + '7.-minuta-do-edital-no-dp-3.321.24_-v.final_ccb_fgv-e-site-pmesp.pdf',
    taf: { barra: ['3 repetições', '5 segundos'], abdominal: ['30', '22'], corrida: ['2.200 m em 12 min', '1.800 m em 12 min'], outros: [['Corrida de 50 m', '8,25 s', '9,50 s']],
      regra: 'São exigidos pelo menos 20 pontos em cada teste e 201 na soma dos quatro. Fazer só o mínimo em todos soma 80 e reprova.' },
    prova: { banca: 'FGV', questoes: '60 questões', tipo: 'Múltipla escolha', texto: 'Redação de até 30 linhas', minimo: '30 de 60 na objetiva e 20 de 40 na redação', detalhe: 'Português 20, Matemática 15, Conhecimentos Gerais 15, Informática 5 e Administração Pública 5.' } },
  pmerj: { sigla: 'PMERJ', cargo: 'Soldado', ano: '2023/2024', nome: 'Edital nº 001/2023 – CFSd', url: FGV + 'edital_cfsd-soldado_completo_1_2_3_4_5_retificacoes.pdf',
    taf: { barra: ['3 repetições', '8 segundos'], abdominal: ['36', '26'], corrida: ['2.400 m em 12 min', '2.400 m em 14 min'], regra: `${CADA} Há altura mínima de 1,65 m para homens e 1,60 m para mulheres.` },
    prova: { banca: 'FGV', questoes: '50 questões', tipo: 'Múltipla escolha', texto: 'Redação de 25 a 30 linhas', minimo: '60 de 100 na objetiva, sem zerar matéria, e 50 de 100 na redação', detalhe: 'Dez questões de cada parte: Português, Matemática, Direitos Humanos, Direito Administrativo com legislação da PMERJ e Direito Penal com Processo Penal.' } },
  pcerj: { sigla: 'PCERJ', cargo: 'Investigador', ano: '2021/2022', nome: 'Edital nº 02 – Investigador Policial', url: FGV + 'edital_2_investigador_policial_maio2022.pdf',
    taf: { semBarra: true, abdominal: ['30', '25'], corrida: ['2.400 m em 12 min', '2.000 m em 12 min'], outros: [['Flexão de braço em 1 min', '30', '20'], ['Corrida de 100 m', '20 s', '22 s']],
      regra: `Não teve barra fixa. ${CADA} Havia só uma tentativa por teste.` },
    prova: { banca: 'FGV', questoes: '100 questões', tipo: 'Múltipla escolha', texto: 'Não teve', minimo: 'Metade dos pontos em cada módulo: 15, 30 e 5', detalhe: 'Português 30, Direito 60 (Penal, Processual Penal, Administrativo e Constitucional) e Informática 10.' } },
  bmrj: { sigla: 'CBMERJ', cargo: 'Cadete (CFO)', ano: '2023/2024', nome: 'Edital CBMERJ – Cadete BM', url: FGV + 'edital-cbmerj-retificado-06.02-2-retificacao.pdf',
    taf: { barra: ['3 repetições', '3 repetições'], abdominal: ['35', '35'], corrida: ['2.400 m em 12 min', '2.400 m em 12 min'], natacao: ['100 m em 2min30s', '100 m em 2min30s'],
      regra: `Os índices foram iguais para homens e mulheres. ${CADA}` },
    prova: { banca: 'FGV', questoes: '100 questões', tipo: 'Múltipla escolha', texto: 'Não teve', minimo: '50 de 100', detalhe: 'Linguagens 30, Ciências Humanas 25, Ciências da Natureza 25 e Matemática 20.' } },
  pcmg: { sigla: 'PCMG', cargo: 'Investigador', ano: '2024/2025', nome: 'Edital nº 04/2024', url: FGV + 'investigador-de-policia-edital-retificado-1_0.pdf',
    taf: { semBarra: true, corrida: ['1.401 m em 12 min', '1.301 m em 12 min'], outros: [['Flexão de braço em 1 min', '16', '9'], ['Impulsão horizontal', '1,65 m', '1,25 m'], ['Corrida de 50 m', '10,3 s', '11,9 s']],
      regra: 'Não teve barra fixa. O mínimo de cada teste vale 2 pontos, mas a soma dos quatro tem de chegar a 60. Fazer só o mínimo reprova.' },
    prova: { banca: 'FGV', questoes: '70 questões', tipo: 'Múltipla escolha', texto: 'Não teve', minimo: '35 de 70', detalhe: 'Português 10, Informática 8, Raciocínio Lógico 6, Lei Orgânica 6, Administrativo 6, Constitucional 6, Penal 5, Processo Penal 5, Medicina Legal 5, Criminologia 5, legislação extravagante 4 e Direitos Humanos 4.' } },
  bmmg: { sigla: 'CBMMG', cargo: 'Soldado', ano: '2026/2027', nome: 'Edital nº 10/2026 – CFSd BM 2027', url: 'https://bombeiros.mg.gov.br/storage/files/303/EDITAL%2010%20de%202026_CFSD__2027.pdf',
    taf: { barra: ['3 repetições', '1 segundo'], abdominal: ['40', '32'], corrida: ['2.400 m em 12min45s', '2.400 m em 16min26s'], natacao: ['50 m, nota por tempo', '50 m, nota por tempo'], outros: [['Vai e vem (shuttle run)', '10,84 s', '12,22 s']],
      regra: 'As marcas são as menores que dão ponto. A nota de cada teste sobe até 20 e entra na classificação, por isso vale fazer mais.' },
    prova: { banca: 'IDECAN', questoes: '50 questões', tipo: 'Múltipla escolha', texto: 'Não teve', minimo: '50 de 100 pontos e um acerto em cada conteúdo', detalhe: 'Português 10, Direitos Humanos e legislação 10, Ciências Naturais 10, Ciências Humanas 10, Raciocínio Lógico 5 e Defesa Civil 5.' } },
  pmpr: { sigla: 'PMPR', cargo: 'Soldado', ano: '2025', nome: 'Edital nº 01 – Soldado PMPR-2025', url: 'https://www.pmpr.pr.gov.br/sites/default/arquivos_restritos/files/documento/2026-08/Edital_n%C2%BA_01_Soldado%20PMPR_2025_final.pdf',
    taf: { barra: ['6 repetições', '15 segundos'], abdominal: ['31', '26'], corrida: ['2.400 m em 11min58s', '2.400 m em 14min07s'], outros: [['Corrida de 300 m', '56 s', '64 s']], regra: CADA },
    prova: { banca: 'IBFC', questoes: '60 questões', tipo: 'Múltipla escolha', texto: 'Redação de 20 a 25 linhas', minimo: '32 de 80 na objetiva e 10 de 20 na redação', detalhe: '40 questões gerais de 1 ponto e 20 específicas de 2 pontos, com mínimo de 12 pontos em cada parte.' } },
  pcpr: { sigla: 'PCPR', cargo: 'Agente de Polícia Judiciária', ano: '2026', nome: 'Edital nº 01/2026', url: FGV + 'copia-1-de-edital-01-2026-pcpr-publicacao.docx.pdf',
    taf: { barra: ['5 repetições', '25 segundos'], abdominal: ['35', '30'], corrida: ['2.400 m em 12 min', '2.000 m em 12 min'], outros: [['Vai e vem (shuttle run)', '11 s', '13 s'], ['Subida na corda', '4 m', '3,60 m']],
      regra: 'Índices para até 29 anos. A partir dos 30, o edital reduz as marcas por faixa de idade.' },
    prova: { banca: 'FGV', questoes: '100 questões', tipo: 'Múltipla escolha', texto: 'Só para Delegado', minimo: '50 de 100', detalhe: 'Português 25, tecnologia e segurança cibernética 25, Ciências Forenses 10 e outras dez matérias com 3 a 5 questões.' } },
  pmal: { sigla: 'PMAL', cargo: 'Soldado', ano: '2026', nome: 'Edital nº 1 – PMAL/2026', url: CEB + 'PM_AL_26/arquivos/E688593023689F1D37AA63ABA2D913FC7B9BA86134008EF9170ECEC2A937871F.pdf',
    taf: { barra: ['4 repetições', '10 segundos'], abdominal: ['40', '30'], corrida: ['2.000 m em 11 min', '1.800 m em 13 min'], natacao: ['50 m em 1min05s', '50 m em 1min05s'], outros: [['Vai e vem (shuttle run)', '11 s', '13 s']], regra: CADA },
    prova: { banca: 'Cebraspe', questoes: '120 itens', tipo: 'Certo ou errado', texto: 'Redação de até 30 linhas', minimo: MINIMO_CEB, detalhe: itens(50, 70), desconta: true } },
  bmal: { sigla: 'CBMAL', cargo: 'Soldado', ano: '2026', nome: 'Edital nº 1 – CBM/AL/2026', url: CEB + 'CBM_AL_26/arquivos/6BFA9F0426CD88BF63320B6DA1CD2920B93240E7AE5975E738DD9BAF4643256F.pdf',
    taf: { barra: ['6 repetições', '12 segundos'], abdominal: ['42', '36'], corrida: ['1.600 m em 8 min', '1.600 m em 9 min'], natacao: ['50 m em 51 s', '50 m em 57 s'], outros: [['Flexão no solo', '26, em quatro apoios', '32, em seis apoios']], regra: CADA },
    prova: { banca: 'Cebraspe', questoes: '120 itens', tipo: 'Certo ou errado', texto: 'Redação de até 30 linhas', minimo: MINIMO_CEB, detalhe: itens(50, 70), desconta: true } },
  pcpe: { sigla: 'PCPE', cargo: 'Agente e Escrivão', ano: '2026', nome: 'Edital nº 1 – PCPE/2026', url: CEB + 'pc_pe_26/arquivos/19E649EFD47D414D072E0EBB585FDBE3E315F1A3D8F6C94626FB29E70ECB66FB.pdf',
    taf: { barra: ['3 repetições', '15 segundos'], corrida: ['2.200 m em 12 min', '1.800 m em 12 min'], natacao: ['50 m em 70 s', '50 m em 80 s'], outros: [['Impulsão horizontal', '1,65 m', '1,35 m']], regra: CADA },
    prova: { banca: 'Cebraspe', questoes: '60 questões', tipo: 'Múltipla escolha', texto: 'Redação de até 30 linhas', minimo: '30 de 60', detalhe: '20 questões de noções de Direito e 40 específicas. Erro não desconta ponto.' } },
  pppe: { sigla: 'PPPE', cargo: 'Policial Penal', ano: '2026/2027', nome: 'Edital nº 1 – SAD-SEAP/PE/2026', url: CEB + 'SEAP_PE_26/arquivos/2327822CE642EE75B289D1FEF1BD0A9FCD699F971AC65A85CA07D3786DCF7AC4.pdf',
    taf: { barra: ['3 repetições', '10 segundos'], abdominal: ['30', '24'], corrida: ['2.200 m em 12 min', '1.800 m em 12 min'], outros: [['Impulsão horizontal', '1,70 m', '1,35 m']], regra: CADA },
    prova: { banca: 'Cebraspe', questoes: '60 questões', tipo: 'Múltipla escolha', texto: 'Redação de até 30 linhas', minimo: '30 de 60 na objetiva e 5 de 10 na redação', detalhe: '20 questões gerais e 40 específicas. Erro não desconta ponto.' } },
  pmma: { sigla: 'PMMA', cargo: 'Soldado', ano: '2026', nome: 'Edital nº 1 – PMMA/2026', url: CEB + 'PM_MA_26/arquivos/55ED07E38D2C967F87CE0B0A96BD0B63C11503459AC788C401A25D534AF98A38.pdf',
    taf: { barra: ['4 repetições', '15 segundos'], abdominal: ['35', '25'], corrida: ['2.200 m em 12 min', '1.900 m em 12 min'], outros: [['Meio sugado em 1 min', '25', '20']], regra: CADA },
    prova: { banca: 'Cebraspe', questoes: '120 itens', tipo: 'Certo ou errado', texto: 'Não teve', minimo: MINIMO_CEB, detalhe: itens(50, 70), desconta: true } },
  pmce: { sigla: 'PMCE', cargo: 'Soldado', ano: '2021/2022', nome: 'Edital nº 01/2021 – PMCE', url: FGV + 'edital-retificado_pmce_versao-final.pdf',
    taf: { barra: ['4 repetições', '8 segundos'], abdominal: ['36', '28'], corrida: ['2.400 m em 12 min', '1.800 m em 12 min'], outros: [['Corrida de 50 m', '8,50 s', '10 s']], regra: CADA },
    prova: { banca: 'FGV', questoes: '80 questões', tipo: 'Múltipla escolha', texto: 'Não teve', minimo: '20 acertos em cada um dos dois módulos', detalhe: '40 questões básicas e 40 específicas, com Direito, Criminologia e Segurança Pública.' } },
  pcpi: { sigla: 'PCPI', cargo: 'Oficial Investigador', ano: '2025/2026', nome: 'Edital nº 02/2025 – PCPI', url: FGV + 'edital-02-2025-pcpi-oficial-investigador-e-peritos-consolidado-6a-retificacao.pdf',
    taf: { barra: ['3 repetições', '10 segundos'], abdominal: ['30', '25'], corrida: ['2.400 m em 12 min', '2.000 m em 12 min'], outros: [['Corrida de 100 m', '20 s', '22 s']], regra: `${CADA} Havia só uma tentativa por teste.` },
    prova: { banca: 'FGV', questoes: '80 questões', tipo: 'Múltipla escolha', texto: 'Redação de até 30 linhas', minimo: '48 de 80, com metade em cada matéria, e 12 de 20 na redação', detalhe: 'Penal 10, Processual Penal 10, Português 8, Informática 8, Piauí 8 e outras sete matérias com 4 a 6 questões.' } },
  pmto: { sigla: 'PMTO', cargo: 'Soldado (CFP)', ano: '2025/2026', nome: 'Edital nº 001/CFP/QPPM-2025', url: FGV + 'edital-cfp-qppm-05.02.26-apos-5a-retificacao.pdf',
    taf: { barra: ['5 repetições', '2 repetições'], abdominal: ['34', '32'], corrida: ['2.350 m em 12 min', '2.050 m em 12 min'], natacao: ['50 m em 60 s', '50 m em 65 s'], outros: [['Flexão no solo', '32, em quatro apoios', '35, em seis apoios'], ['Flexibilidade', 'por idade', 'por idade']],
      regra: 'Índices para até 25 anos. A partir dos 26, as marcas são um pouco menores.' },
    prova: { banca: 'FGV', questoes: '54 questões', tipo: 'Múltipla escolha', texto: 'Redação de 20 a 30 linhas', minimo: '14 pontos nos gerais, 26 nos específicos e 48 de 80 no total', detalhe: '28 questões gerais de 1 ponto e 26 específicas de 2 pontos, com Direito Penal Militar e normas da PMTO.' } },
  pmpa: { sigla: 'PMPA', cargo: 'Praça', ano: '2023/2024', nome: 'Edital nº 1 – CFP/PMPA/2023', url: CEB + 'PM_PA_23_CFP/arquivos/ED_1_PMPA_CFP_ABERTURA_ATUALIZADO_RET_5.PDF',
    taf: { barra: ['4 repetições', '16 segundos'], abdominal: ['40', '35'], corrida: ['2.400 m em 12 min', '2.000 m em 12 min'], outros: [['Flexão no solo', '30, em quatro apoios', '30, em seis apoios']], regra: CADA },
    prova: { banca: 'Cebraspe', questoes: '60 questões', tipo: 'Múltipla escolha', texto: 'Não teve', minimo: '10 pontos nos básicos e 40 nos específicos', detalhe: '20 questões básicas de 1 ponto e 40 específicas de 2 pontos. Erro não desconta ponto.' } }
};
/* "5 segundos" é tempo de sustentação; "3 repetições" é barra feita com o corpo subindo. */
const barra = v => /segundo/.test(v) ? `${v} de sustentação` : v;
/* Frase curta com o índice do edital, usada no cartão do produto de treino. */
export function treinoDoEdital(id) {
  const x = EDITAIS[id]; if (!x) return { treino: 'treino', texto: '' };
  const { taf } = x;
  if (taf.semBarra) return { treino: 'corrida', texto: `O edital de ${x.ano} para ${x.cargo} da ${x.sigla} não cobrou barra. Pediu ${taf.corrida[0]} para homens e ${taf.corrida[1]} para mulheres.` };
  const iguais = taf.barra[0] === taf.barra[1];
  return { treino: 'treino', texto: `O edital de ${x.ano} para ${x.cargo} pediu, na barra, ${iguais ? barra(taf.barra[0]) + ' para todos' : `${barra(taf.barra[0])} para homens e ${barra(taf.barra[1])} para mulheres`}.` };
}
