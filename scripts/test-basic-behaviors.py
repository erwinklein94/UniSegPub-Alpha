#!/usr/bin/env python3
"""Testes básicos de proteção dos comportamentos principais do UniSegPub.

O objetivo é proteger contratos estruturais do site estático sem depender de
framework, navegador real ou pacotes externos.

Executar na raiz do projeto:
  python scripts/test-basic-behaviors.py
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
import xml.etree.ElementTree as ET
from dataclasses import dataclass
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit


@dataclass
class TestResult:
    name: str
    ok: bool
    details: str = ""


class MiniHtmlParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.tags: list[tuple[str, dict[str, str]]] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        self.tags.append((tag.lower(), {key.lower(): value or "" for key, value in attrs}))

    def handle_startendtag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        self.handle_starttag(tag, attrs)


ROOT = Path(__file__).resolve().parents[1]

PUBLIC_PAGES = [
    "index.html",
    "remuneracao.html",
    "direitos.html",
    "brasoes.html",
    "concursos.html",
    "comparar-carreiras.html",
    "acoes-judiciais.html",
    "associacoes-sindicatos.html",
    "produtos.html",
    "anuncie.html",
    "base-legal.html",
    "poderes-deveres.html",
    "noticias.html",
    "guia-instituicoes.html",
    "parceiros.html",
    "404.html",
]

# Páginas do layout atual (usp-*); base-legal e poderes-deveres ainda usam o layout anterior.
APP_PAGES = [
    "index.html",
    "remuneracao.html",
    "direitos.html",
    "brasoes.html",
    "concursos.html",
    "comparar-carreiras.html",
    "acoes-judiciais.html",
    "associacoes-sindicatos.html",
    "produtos.html",
    "noticias.html",
    "guia-instituicoes.html",
    "anuncie.html",
]

EXPECTED_DATA_PAGE = {
    "index.html": "principal",
    "remuneracao.html": "remuneracao",
    "direitos.html": "direitos",
    "brasoes.html": "brasoes",
    "concursos.html": "concursos",
    "comparar-carreiras.html": "comparar",
    "acoes-judiciais.html": "acoes",
    "associacoes-sindicatos.html": "associacoes",
    "produtos.html": "produtos",
    "anuncie.html": "parceiros",
    "404.html": "404",
}

# Elementos que o JavaScript de cada página procura pelo id.
PAGE_TARGETS = {
    "index.html": ["inicio-consulta", "quick-type", "quick-uf", "quick-load", "quick-status", "site-search", "uf-grid"],
    "remuneracao.html": [
        "remu-filtro-instituicao", "remu-filtro-esfera", "lista-remuneracao", "remu-busca-cargo",
        "remu-total-cargos", "remu-menor-total", "remu-maior-total",
    ],
    "direitos.html": ["page-direitos", "cargo_dir", "situacao_dir", "tempo_dir", "idade_dir", "sexo_dir", "txt-inst-dir", "resultados_dir"],
    "brasoes.html": ["page-brasoes", "txt-inst-brasoes", "brasoes_historia_resultado"],
    "concursos.html": ["page-concursos", "concurso-filtros", "concurso-busca", "concurso-resultado", "concursos-dados"],
    "comparar-carreiras.html": ["page-comparar", "comparador-esfera", "comparador-uf", "comparador-busca", "comparador-selecao", "comparador-cards"],
    "acoes-judiciais.html": ["page-acoes", "txt-inst-acoes", "lista-acoes"],
    "associacoes-sindicatos.html": ["page-associacoes", "txt-inst-assoc", "lista-associacoes"],
    "produtos.html": ["vitrine-busca", "vitrine-limpar", "vitrine-vazia"],
    "anuncie.html": ["page-parceiros", "contato_nome", "contato_email", "contato_assunto", "contato_mensagem", "char-counter"],
    "base-legal.html": ["sidebar", "menuOverlay", "header-resumo-criacao", "instituicao_header"],
    "poderes-deveres.html": ["page-poderes", "sidebar", "menuOverlay", "header-resumo-criacao", "instituicao_header"],
}

SHARED_SHELL_CLASSES = ["usp-topline", "usp-header", "usp-nav", "usp-footer"]

# Cada script usa globais definidos pelos anteriores: todos adiados (defer), nesta ordem.
DATA_SCRIPT_ORDER = [
    "js/services/dados-portal.js",
    "js/data/portal-config.js",
    "js/data/bases-conteudo.js",
    "js/ui/navegacao-ui.js",
    "js/services/remuneracao.js",
    "js/data/header-brasoes-config.js",
    "js/ui/header-estados.js",
]

# Páginas que só usam o catálogo não devem baixar todos os datasets.
PRODUCT_ONLY_PAGES = ["index.html", "comparar-carreiras.html", "noticias.html", "concursos.html", "brasoes.html", "produtos.html", "acoes-judiciais.html"]

STATIC_DATA_CONTRACTS = {
    "js/data/portal-config.js": ["const HEADER_BRASIL_FLAG", "const INSTITUICOES_VALIDAS"],
    "js/data/bases-conteudo.js": ["let currTabela", "let currInst", "let headerModoInicialPortal"],
    "js/data/header-brasoes-config.js": ["window.EXTENSOES_BRASAO_SUPORTADAS", "window.HEADER_INSTITUICOES_IMAGENS_ALIASES"],
}


class TestFailure(Exception):
    pass


def read_text(rel: str) -> str:
    return (ROOT / rel).read_text(encoding="utf-8")


def assert_true(condition: bool, message: str) -> None:
    if not condition:
        raise TestFailure(message)


def parse_html(rel: str) -> MiniHtmlParser:
    parser = MiniHtmlParser()
    parser.feed(read_text(rel))
    return parser


def attrs_for(rel: str, tag: str) -> list[dict[str, str]]:
    return [attrs for found_tag, attrs in parse_html(rel).tags if found_tag == tag]


def tag_has_attr(rel: str, tag: str, attr: str, value: str | None = None) -> bool:
    for attrs in attrs_for(rel, tag):
        if attr not in attrs:
            continue
        if value is None or attrs[attr] == value:
            return True
    return False


def id_exists(html: str, element_id: str) -> bool:
    return bool(re.search(rf'\bid=["\']{re.escape(element_id)}["\']', html))


def src_without_query(src: str) -> str:
    return src.split("?", 1)[0].split("#", 1)[0]


def is_external_or_special(url: str) -> bool:
    if not url:
        return True
    lower = url.strip().lower()
    return (
        lower.startswith("#")
        or lower.startswith("http://")
        or lower.startswith("https://")
        or lower.startswith("mailto:")
        or lower.startswith("tel:")
        or lower.startswith("data:")
        or lower.startswith("javascript:")
        or lower.startswith("//")
    )


def local_path_from_url(url: str) -> Path | None:
    if is_external_or_special(url):
        return None
    path = unquote(src_without_query(url.strip()))
    if not path:
        return None
    return ROOT / (path.lstrip("/") or "index.html")


def script_sources(rel: str) -> list[str]:
    sources: list[str] = []
    for attrs in attrs_for(rel, "script"):
        src = attrs.get("src")
        if src:
            sources.append(src_without_query(src))
    return sources


def run_command(command: list[str], timeout: int = 30) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        command,
        cwd=ROOT,
        text=True,
        capture_output=True,
        timeout=timeout,
    )


def test_required_pages_exist() -> None:
    for page in PUBLIC_PAGES:
        assert_true((ROOT / page).is_file(), f"Página pública ausente: {page}")


def test_html_metadata_and_data_page() -> None:
    for page in PUBLIC_PAGES:
        html = read_text(page)
        assert_true("<!DOCTYPE html>" in html[:80], f"{page}: DOCTYPE ausente")
        assert_true("<html" in html, f"{page}: tag html ausente")
        assert_true("<head>" in html, f"{page}: head ausente")
        assert_true("<title>" in html, f"{page}: title ausente")
        assert_true('name="description"' in html or "name='description'" in html, f"{page}: meta description ausente")
        assert_true('rel="canonical"' in html or "rel='canonical'" in html, f"{page}: canonical ausente")

    for page, expected in EXPECTED_DATA_PAGE.items():
        if page == "parceiros.html":
            continue
        html = read_text(page)
        assert_true(f'data-page="{expected}"' in html, f"{page}: data-page esperado não encontrado: {expected}")


def test_shared_shell_contracts() -> None:
    routes = [page for page in APP_PAGES if page != "anuncie.html"]
    for page in APP_PAGES:
        html = read_text(page)
        for css_class in SHARED_SHELL_CLASSES:
            assert_true(f'class="{css_class}"' in html, f"{page}: estrutura obrigatória ausente: {css_class}")

        nav = re.search(r'<nav class="usp-nav".*?</nav>', html, re.DOTALL)
        assert_true(bool(nav), f"{page}: menu principal ausente")
        for route in routes:
            assert_true(f'href="{route}"' in nav.group(0), f"{page}: rota ausente do menu: {route}")


def test_active_menu_contracts() -> None:
    for page in APP_PAGES:
        marcados = [
            attrs.get("href") for attrs in attrs_for(page, "a")
            if "is-active" in attrs.get("class", "").split() or attrs.get("aria-current") == "page"
        ]
        assert_true(bool(marcados) and set(marcados) == {page}, f"{page}: item ativo do menu incorreto: {marcados}")


def test_page_specific_dom_targets() -> None:
    for page, targets in PAGE_TARGETS.items():
        html = read_text(page)
        for target in targets:
            assert_true(id_exists(html, target), f"{page}: alvo DOM usado por JS ausente: {target}")


def test_local_references_exist() -> None:
    missing: list[str] = []

    for page in PUBLIC_PAGES:
        parser = parse_html(page)
        for tag, attrs in parser.tags:
            for attr in ("src", "href"):
                if attr not in attrs:
                    continue
                local = local_path_from_url(attrs[attr])
                if local is None:
                    continue
                if not local.exists():
                    missing.append(f"{page}: {attr}={attrs[attr]}")

    assert_true(not missing, "Referências locais ausentes:\n" + "\n".join(missing[:40]))


def test_target_blank_rel_noopener() -> None:
    offenders: list[str] = []

    for page in PUBLIC_PAGES:
        for attrs in attrs_for(page, "a"):
            if attrs.get("target", "").lower() != "_blank":
                continue
            rel = attrs.get("rel", "").lower()
            if "noopener" not in rel:
                offenders.append(f"{page}: href={attrs.get('href', '')}")

    assert_true(not offenders, "Links target=_blank sem noopener:\n" + "\n".join(offenders[:40]))


def test_script_order_contracts() -> None:
    for page in PUBLIC_PAGES:
        sources = script_sources(page)
        if "js/ui/header-estados.js" not in sources:
            continue
        for script in DATA_SCRIPT_ORDER:
            assert_true(script in sources, f"{page}: script obrigatório ausente: {script}")
        positions = [sources.index(script) for script in DATA_SCRIPT_ORDER]
        assert_true(positions == sorted(positions), f"{page}: ordem de scripts quebrada")


def test_datasets_por_pagina() -> None:
    for page in PUBLIC_PAGES:
        for attrs in attrs_for(page, "script"):
            if src_without_query(attrs.get("src", "")) != "js/services/dados-portal.js":
                continue
            keys = attrs.get("data-chaves", "").split(",")
            if page in PRODUCT_ONLY_PAGES:
                assert_true("UNISEGPUB_PRODUTOS" in keys, f"{page}: baixa todos os datasets sem precisar")
            else:
                assert_true(keys == [""], f"{page}: usa mais datasets do que os declarados em data-chaves")


def test_static_data_contracts() -> None:
    for rel, snippets in STATIC_DATA_CONTRACTS.items():
        path = ROOT / rel
        assert_true(path.is_file(), f"Arquivo de dados obrigatório ausente: {rel}")
        text = path.read_text(encoding="utf-8")
        for snippet in snippets:
            assert_true(snippet in text, f"{rel}: contrato ausente: {snippet}")

    header = read_text("js/ui/header-estados.js")
    assert_true(
        "window.EXTENSOES_BRASAO_SUPORTADAS || ['webp']" in header,
        "header-estados.js: fallback de extensões de brasão ausente",
    )
    assert_true(
        "window.HEADER_INSTITUICOES_IMAGENS_ALIASES || {}" in header,
        "header-estados.js: fallback de aliases de imagem ausente",
    )


def test_js_syntax() -> None:
    failures: list[str] = []
    for js_file in sorted((ROOT / "js").rglob("*.js")):
        result = run_command(["node", "--check", str(js_file)], timeout=20)
        if result.returncode != 0:
            failures.append(f"{js_file.relative_to(ROOT)}\n{result.stderr.strip()}")

    assert_true(not failures, "Falhas de sintaxe JS:\n" + "\n".join(failures[:10]))


def test_brasoes_json_and_images() -> None:
    data = json.loads(read_text("brasoes-mapeados-webp.json"))
    assert_true(isinstance(data, dict), "brasoes-mapeados-webp.json deve ser objeto")
    assert_true(len(data) >= 80, "brasoes-mapeados-webp.json parece incompleto")

    missing: list[str] = []
    for key, rel in data.items():
        assert_true(isinstance(key, str) and key, "Chave de brasão inválida")
        assert_true(isinstance(rel, str) and rel.endswith(".webp"), f"{key}: caminho inválido: {rel}")
        if not (ROOT / rel).is_file():
            missing.append(f"{key}: {rel}")

    assert_true(not missing, "Imagens de brasões ausentes:\n" + "\n".join(missing[:40]))


def test_templates_generate_current_html() -> None:
    script = ROOT / "scripts" / "build-static-pages.py"
    if not script.is_file():
        return

    result = run_command([sys.executable, "scripts/build-static-pages.py", "--check"], timeout=30)
    assert_true(
        result.returncode == 0,
        "Templates não geram o HTML público atual:\n" + result.stdout + result.stderr,
    )


def test_sitemap_and_robots() -> None:
    sitemap = ROOT / "sitemap.xml"
    robots = ROOT / "robots.txt"
    assert_true(sitemap.is_file(), "sitemap.xml ausente")
    assert_true(robots.is_file(), "robots.txt ausente")

    tree = ET.parse(sitemap)
    namespace = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9"}
    locs = [node.text or "" for node in tree.findall(".//sm:loc", namespace)]

    assert_true(locs, "sitemap.xml sem URLs")
    for loc in locs:
        url_path = urlsplit(loc).path
        path = url_path.strip("/")
        if not path:
            path = "index.html"

        candidate = ROOT / path
        if url_path.endswith("/") and path != "index.html":
            candidate = ROOT / path / "index.html"

        assert_true(candidate.is_file(), f"sitemap aponta para arquivo ausente: {loc}")

    robots_text = robots.read_text(encoding="utf-8")
    assert_true("Sitemap:" in robots_text, "robots.txt sem linha Sitemap")


def test_no_risky_web_filenames() -> None:
    risky_chars = set("#?%&+")
    offenders: list[str] = []

    for folder in ["img", "css", "js"]:
        for path in (ROOT / folder).rglob("*"):
            if path.is_file() and any(char in path.name for char in risky_chars):
                offenders.append(str(path.relative_to(ROOT)))

    for page in PUBLIC_PAGES:
        if any(char in page for char in risky_chars):
            offenders.append(page)

    assert_true(not offenders, "Arquivos web com caracteres arriscados:\n" + "\n".join(offenders[:40]))


TESTS = [
    ("páginas públicas existem", test_required_pages_exist),
    ("metadados HTML e data-page", test_html_metadata_and_data_page),
    ("estrutura compartilhada do app", test_shared_shell_contracts),
    ("menu ativo por página", test_active_menu_contracts),
    ("alvos DOM dos fluxos principais", test_page_specific_dom_targets),
    ("referências locais existem", test_local_references_exist),
    ("target=_blank protegido", test_target_blank_rel_noopener),
    ("ordem crítica de scripts", test_script_order_contracts),
    ("datasets baixados por página", test_datasets_por_pagina),
    ("contratos de dados estáticos", test_static_data_contracts),
    ("sintaxe JS", test_js_syntax),
    ("JSON e imagens de brasões", test_brasoes_json_and_images),
    ("templates geram HTML atual", test_templates_generate_current_html),
    ("sitemap e robots", test_sitemap_and_robots),
    ("nomes web sem caracteres arriscados", test_no_risky_web_filenames),
]


def main() -> int:
    results: list[TestResult] = []

    for name, fn in TESTS:
        try:
            fn()
            results.append(TestResult(name=name, ok=True))
        except Exception as exc:  # noqa: BLE001 - script de teste precisa capturar falhas variadas
            results.append(TestResult(name=name, ok=False, details=str(exc)))

    passed = sum(1 for result in results if result.ok)
    total = len(results)

    print(f"\nUniSegPub — testes básicos: {passed}/{total} passaram\n")
    for result in results:
        status = "OK" if result.ok else "FALHA"
        print(f"[{status}] {result.name}")
        if result.details:
            print(result.details.rstrip())
            print()

    return 0 if passed == total else 1


if __name__ == "__main__":
    raise SystemExit(main())
