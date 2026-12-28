# Ações Judiciais: página refeita em 28/12/2026

## O que mudou

A página trocou os cartões por instituição, quase todos com o mesmo texto, por:

- 23 assuntos nacionais, cada um com uma resposta curta e as decisões que a sustentam;
- decisões por estado, com o que o STF deixou para a Justiça local e as leis para consultar;
- escolha da corporação (110), que junta as decisões que a citam e os assuntos da carreira;
- lista do que mudou nos últimos 12 meses.

Tudo foi conferido no STF, no STJ, no Planalto, nas Assembleias e no TJSP em 28/12/2026. Todos os links externos foram abertos no mesmo dia.

## Onde editar

| O quê | Arquivo |
|---|---|
| Decisões, assuntos, leis e datas | `data/acoes-judiciais.json` |
| Abertura, legenda, passos, perguntas e avisos | `acoes-judiciais.html`, fora dos blocos `ACOES_…` |
| Aparência e comportamento | `css/pages/acoes-onepage.css` e `js/pages/acoes-onepage.js` |

Depois de editar:

```sh
python scripts/build-acoes.py          # monta a página e os partials
python scripts/build-acoes.py --check  # o mesmo teste que roda no GitHub
```

Mude `revisadoEm` só depois de conferir as fontes: essa data aparece na página. Uma mudança recente entra na lista de novidades pelo campo `novidade` da decisão e sai sozinha depois de 12 meses. Faça o commit e só então rode `python scripts/generate-sitemap.py`, em outro commit.

## Regras do conteúdo

- Nunca inventar número, data, situação ou nome de entidade. Sem fonte oficial, o item não entra.
- A resposta curta diz o que foi decidido, sem prometer resultado.
- `situacao` diz em que ponto está: `decidido`, `parte`, `provisorio`, `pendente`, `local` (depende da lei do estado) ou `lei`.
- Notícia só do próprio tribunal. Se ela divergir do andamento do processo, vale o andamento.
- Link de Tema do STF: `tema.asp?num=N`. O endereço antigo, só com `numeroTema`, dá erro 400.
- O portal do STF recusa programas como o `curl`; confira pelo navegador, com pausa entre as páginas.

## O que acompanhar

- ADI 8068 (mulheres da Polícia Civil de SP): plenário virtual de 05 a 16/02/2027.
- Ainda sem decisão final: ADI 7727; Temas 635 (quem está na ativa), 1226, 1397 e 1469; ADIs 7094 (RO), 7333 (CE), 7857 e 7993 (AM), 7921 (RJ), 7948 e 8017 (MT).
- Falta o encerramento das ADIs 7069 (GO), 7469 (SC) e 7781 (SP).
- Parecer JL-04/2020 da AGU (PF): sem aviso de revogação no Planalto em 28/12/2026. Ele não cita a PRF pelo nome.

## Erro antigo que não deve voltar

O Tema 1326 do STF trata do teto das requisições de pequeno valor (RPV). O do abono de permanência é o 888.

## Arquivos sem uso nesta página

`js/pages/acoes-supabase.js`, `js/pages/acoes-conteudo-estatico.js` e `data/acoes-judiciais-complemento.json` continuam guardados, assim como os registros no Supabase. A página nova não lê nenhum deles.
