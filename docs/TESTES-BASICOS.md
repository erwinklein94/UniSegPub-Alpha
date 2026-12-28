# Testes básicos do UniSegPub

## Objetivo

Proteger os comportamentos principais do projeto durante refatorações pequenas e médias, sem depender de framework, navegador real ou pacotes externos.

## Comando principal

Na raiz do projeto:

```bash
python scripts/test-basic-behaviors.py
```

## O que os testes cobrem

- Existência das páginas públicas, metadados mínimos, `canonical` e `data-page`.
- Estrutura do layout atual (`usp-*`), menu principal e item ativo.
- IDs que o JavaScript de cada página procura.
- Referências locais de `href` e `src`, e links `target="_blank"` com `noopener`.
- Ordem dos scripts que dependem de globais.
- Conjuntos de dados baixados por página (`data-chaves`).
- Sintaxe JavaScript com `node --check`.
- JSON de brasões e existência das imagens.
- Templates gerando o HTML público atual.
- `sitemap.xml`, `robots.txt` e nomes de arquivos sem caracteres arriscados.

## Quando rodar

Rodar antes e depois de cada refatoração:

```bash
python scripts/test-basic-behaviors.py
```

Se algum teste falhar, a alteração deve parar até a causa ser entendida.
