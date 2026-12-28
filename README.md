# Universo Segurança Pública

Site estático de [universosegpub.com.br](https://universosegpub.com.br), publicado pelo GitHub Pages a partir da `main`. HTML, CSS e JavaScript sem framework; dados em JSON versionado e no Supabase.

## De onde vêm os dados

| Conteúdo | Fonte |
|---|---|
| Destaques de concursos | `data/concursos/destaques.json` e `data/inicio/concursos.json`, com revisão editorial a cada duas semanas (`docs/REVISAO-CONCURSOS.md`); o HTML é gerado por `npm run build:concursos` e `npm run build:home` |
| Guias de salário e páginas de concurso (`artigos/`) | gerados por `npm run build:editorial` a partir de `scripts/lib/`; não edite o HTML. O passo a passo está em `docs/SEO.md` |
| Remuneração | `data/remuneracao/<id>.json`; o Supabase só é consultado se o JSON não abrir. Alguns valores e fontes de apoio ficam em `js/services/remuneracao.js` |
| Produtos e bases do cabeçalho | tabela `datasets`, por `js/services/dados-portal.js` |
| Cards de Ações, Associações, Brasões, Direitos e Poderes | tabela `cards_estaticos`, por `js/pages/cards-estaticos-supabase.js` |

`dados-portal.js` guarda os datasets no navegador por 6 horas e, a cada visita, baixa só o que mudou. Páginas que precisam de poucos conjuntos os declaram na própria tag, em `data-chaves`.

**Projeto Supabase:** `https://luggjibketdxztvsgzgo.supabase.co`. A chave publishable está em `js/services/supabase-api.js`; ela é pública e limitada pelas regras de acesso (RLS). A `service_role` nunca deve ir para o navegador nem para o repositório.

## Editar páginas

As páginas em `src/pages/*.template.html` são montadas com os blocos de `partials/pages/`.

```bash
python scripts/build-static-pages.py --check   # template e página estão iguais?
python scripts/build-static-pages.py --sync    # editou o HTML da raiz: atualiza os templates
python scripts/build-static-pages.py --write   # editou os templates: regrava as páginas
```

Rode `--sync` depois de editar uma página direto na raiz. Sem isso, o próximo `--write` devolve a página à versão antiga.

Ao alterar um CSS ou JS, troque o `?v=` dele nas páginas para o navegador baixar a versão nova.

## Testes

```bash
npm test
```

O mesmo comando roda no GitHub a cada push e pull request (`.github/workflows/testes.yml`). Depois de alterar páginas, atualize também o mapa do site: `npm run build:seo`.

## Robôs de pesquisa (OpenAI)

Todos são manuais, na aba Actions, e usam o segredo `OPENAI_API_KEY`.

- **Remuneração:** grava em `data/remuneracao/candidatas/` para conferência; não altera tabelas já revisadas. Começa pelas instituições há mais tempo sem pesquisa.
- **Concursos** e **PMESP - Concursos:** atualizam `data/concursos/<id>.json`, que hoje **nenhuma página pública lê**. Rodar só se for usar esses dados.

Se uma instituição falhar, as demais são salvas e a execução termina em vermelho.

## Banco de dados

As migrations ficam em `supabase/migrations/`, na ordem do nome. `scripts/test-acessos.sql` e `scripts/test-admin-produtos.sql` conferem permissões e desfazem tudo no fim.

Importação inicial dos JSONs (`config/`, `data/concursos/` e `data/remuneracao/`):

```bash
npm install
export SUPABASE_URL="https://SEU-PROJETO.supabase.co"
export SUPABASE_SERVICE_ROLE_KEY="SUA_SERVICE_ROLE_KEY"
npm run import:supabase
```

## Mais detalhes

- [Integração e pendências do AdSense](docs/ADSENSE-2026-10-19.md)
- [Comparador, guias e transparência das fontes](docs/ADEQUACAO-EDITORIAL-ADSENSE-2026-10-19.md)
- [Painel do administrador](docs/PAINEL-ADMIN.md) e [Google Analytics no painel](docs/GOOGLE-ANALYTICS-ADMIN.md)
- [Hotmart](docs/INTEGRACAO-HOTMART.md), [Shopee](docs/SHOPEE-API.md) e [revisão dos produtos](docs/REVISAO-PRODUTOS.md)
- [Migração do Supabase](docs/MIGRACAO-SUPABASE-2026-10-18.md)
