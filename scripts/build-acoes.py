#!/usr/bin/env python3
"""Gera a página Ações judiciais a partir de data/acoes-judiciais.json.

Uso:
  python scripts/build-acoes.py          grava acoes-judiciais.html e os partials
  python scripts/build-acoes.py --check  só confere se a página está em dia

O texto das decisões fica no JSON. O restante da página (abertura, perguntas,
avisos) fica no próprio HTML, fora dos blocos ACOES_*:INICIO/FIM.
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
from datetime import date, timedelta
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PAGINA = ROOT / "acoes-judiciais.html"
DIAS_DE_NOVIDADE = 365
NOVIDADES_ABERTAS = 8

ETIQUETAS = {
    "decidido": "Já decidido",
    "parte": "Parte decidida",
    "provisorio": "Decisão provisória",
    "pendente": "Ainda sem decisão",
    "local": "Depende da lei do estado",
    "lei": "Lei em vigor",
}
CARREIRAS = {"pm": "PM", "bm": "Bombeiros", "pc": "Polícia Civil", "pp": "Polícia Penal", "pf": "PF", "prf": "PRF"}
UFS = {
    "AC": "Acre", "AL": "Alagoas", "AP": "Amapá", "AM": "Amazonas", "BA": "Bahia", "CE": "Ceará",
    "DF": "Distrito Federal", "ES": "Espírito Santo", "GO": "Goiás", "MA": "Maranhão", "MT": "Mato Grosso",
    "MS": "Mato Grosso do Sul", "MG": "Minas Gerais", "PA": "Pará", "PB": "Paraíba", "PR": "Paraná",
    "PE": "Pernambuco", "PI": "Piauí", "RJ": "Rio de Janeiro", "RN": "Rio Grande do Norte",
    "RS": "Rio Grande do Sul", "RO": "Rondônia", "RR": "Roraima", "SC": "Santa Catarina", "SP": "São Paulo",
    "SE": "Sergipe", "TO": "Tocantins", "BR": "Polícia Federal e PRF",
}
MESES = "janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro".split()
SITES = {"planalto.gov.br": "no site do Planalto", "al.sp.gov.br": "na Assembleia de São Paulo"}


def ler_json(caminho: str):
    return json.loads((ROOT / caminho).read_text(encoding="utf-8"))


def carreira(inst: str) -> str:
    return inst if inst in ("pf", "prf") else inst[:2]


def lista(itens: list[str]) -> str:
    return itens[0] if len(itens) == 1 else f"{', '.join(itens[:-1])} e {itens[-1]}"


def nomes_carreiras(ids) -> str:
    return lista([nome for chave, nome in CARREIRAS.items() if chave in ids])


def data_br(valor: str) -> str:
    partes = valor.split("-")
    return f"{MESES[int(partes[1]) - 1]} de {partes[0]}" if len(partes) == 2 else "/".join(reversed(partes))


def link_externo(url: str, texto: str, descricao: str = "") -> str:
    aria = f' aria-label="{escape(descricao)}"' if descricao else ""
    return f'<a href="{escape(url)}" target="_blank" rel="noopener noreferrer"{aria}>{escape(texto)} <span aria-hidden="true">↗</span></a>'


def link_tema(numero: int) -> str:
    return f"https://portal.stf.jus.br/jurisprudenciaRepercussao/tema.asp?num={numero}"


def ancora(d: dict) -> str:
    return d.get("id") or f"{d.get('classe', d['tipo']).lower()}-{d['numero']}"


def fonte(d: dict) -> tuple[str, str]:
    """Rótulo do cartão e link da página oficial."""
    tipo, numero = d["tipo"], d.get("numero")
    if tipo == "tema":
        return f"STF · Tema {numero}", link_externo(link_tema(numero), f"Ver o Tema {numero} no STF")
    if tipo == "stj":
        url = ("https://processo.stj.jus.br/repetitivos/temas_repetitivos/pesquisa.jsp?novaConsulta=true"
               f"&tipo_pesquisa=T&cod_tema_inicial={numero}&cod_tema_final={numero}")
        return f"STJ · Tema {numero}", link_externo(url, f"Ver o Tema {numero} no STJ")
    if tipo == "sv":
        return f"STF · Súmula Vinculante {numero}", link_externo(d["link"], f"Ver a Súmula Vinculante {numero} no STF")
    if tipo == "stf":
        url = f"https://portal.stf.jus.br/processos/listarProcessos.asp?classe={d['classe']}&numeroProcesso={numero}"
        return f"STF · {d['classe']} {numero}", link_externo(url, f"Ver a {d['classe']} {numero} no STF")
    if tipo == "tj":
        return d["norma"], link_externo(d["link"], "Ver a decisão no site do tribunal")
    site = next((nome for dominio, nome in SITES.items() if dominio in d["link"]), "no site oficial")
    return d["norma"], link_externo(d["link"], f"Ler {site}", f"Ler {site}: {d['norma']}")


def datas(d: dict) -> str:
    if "aceitoEm" in d:
        return f"Aceito para julgamento em {data_br(d['aceitoEm'])}"
    if d.get("situacao") == "pendente" and "noticiaDe" in d:
        return f"Ação noticiada pelo STF em {data_br(d['noticiaDe'])}"
    partes = []
    if "julgado" in d:
        partes.append(f"decisão de {data_br(d['julgado'])}")
    elif "noticiaDe" in d:
        partes.append(f"notícia de {data_br(d['noticiaDe'])}")
    if "atualizadoEm" in d:
        partes.append(f"mudada em {data_br(d['atualizadoEm'])}")
    if "encerrado" in d:
        partes.append(("definitiva desde " if "julgado" in d else "decisão definitiva desde ") + data_br(d["encerrado"]))
    texto = ", ".join(partes)
    return texto[:1].upper() + texto[1:]


def etiqueta(situacao: str) -> str:
    return f'<span class="acao-etiqueta acao-etiqueta--{situacao}">{ETIQUETAS[situacao]}</span>'


class Pagina:
    def __init__(self) -> None:
        self.dados = ler_json("data/acoes-judiciais.json")
        self.revisado = date.fromisoformat(self.dados["revisadoEm"])
        ordem = list(CARREIRAS)
        corporacoes = sorted(ler_json("config/concursos-instituicoes.json"), key=lambda i: ordem.index(carreira(i["id"])))
        self.inst = {item["id"]: item for item in corporacoes}
        self.brasoes = ler_json("brasoes-mapeados-webp.json")
        self.estados = {estado["uf"]: estado for estado in self.dados["estados"]}
        self.titulos: dict[str, str] = {}
        self.conferir()

    # ---------------------------------------------------------------- conferência
    def conferir(self) -> None:
        """Impede publicar âncora repetida, corporação inexistente, data torta ou link interno quebrado."""
        erros: list[str] = []
        familias = {familia["id"] for familia in self.dados["familias"]}

        def registrar(chave: str, titulo: str) -> None:
            if chave in self.titulos:
                erros.append(f"identificador repetido: {chave}")
            self.titulos[chave] = titulo

        def decisao(d: dict, titulo: str) -> None:
            chave = ancora(d)
            registrar(chave, titulo)
            if d.get("situacao", "decidido") not in ETIQUETAS:
                erros.append(f"{chave}: situação desconhecida")
            for campo in ("julgado", "encerrado", "aceitoEm", "noticiaDe", "atualizadoEm"):
                valor = d.get(campo)
                if valor and date.fromisoformat(valor if len(valor) == 10 else valor + "-01") > self.revisado:
                    erros.append(f"{chave}: {campo} depois da revisão")
            if "link" in d and not d["link"].startswith("https://"):
                erros.append(f"{chave}: link sem https")

        for assunto in self.dados["assuntos"]:
            registrar(assunto["id"], assunto["titulo"])
            if assunto["familia"] not in familias or assunto["situacao"] not in ETIQUETAS or not assunto["publicos"]:
                erros.append(f"{assunto['id']}: família, situação ou público inválido")
            for d in assunto["decisoes"]:
                decisao(d, d["titulo"])
        for uf, estado in self.estados.items():
            for d in estado["decisoes"]:
                decisao(d, f"{UFS[uf]}: {d['titulo']}")
            for norma in estado.get("leis", []):
                decisao({"tipo": "lei", **norma}, f"{UFS[uf]}: {norma['norma']}")
            for item in estado["decisoes"] + estado.get("leis", []) + estado.get("dependeDaLei", []):
                if not item.get("inst") or set(item["inst"]) - set(self.inst):
                    erros.append(f"{uf}: corporação ausente ou desconhecida em {item.get('titulo') or item['texto']}")
        for assunto in self.dados["assuntos"]:
            erros += [f"{assunto['id']}: veja também aponta para {alvo}" for alvo in assunto.get("vejaTambem", []) if alvo not in self.titulos]
        erros += [f"sem brasão: {inst}" for inst in self.inst if not (ROOT / self.brasoes.get(inst, "-")).is_file()]
        erros += [f"estado ausente: {uf}" for uf in UFS if uf not in self.estados]
        if erros:
            raise SystemExit("data/acoes-judiciais.json:\n  " + "\n  ".join(erros))

    # ---------------------------------------------------------------- pedaços
    def siglas(self, ids: list[str]) -> str:
        return " · ".join(self.inst[inst]["sigla"] for inst in ids)

    def cartao(self, d: dict, nivel: int, publicos: list[str] | None = None) -> str:
        """Cartão de uma decisão. Nos assuntos recebe o público; nos estados, traz as corporações."""
        rotulo, link = fonte(d)
        if publicos is None:
            atributo = f'data-inst="{" ".join(d["inst"])}"'
            topo = etiqueta(d.get("situacao", "lei" if d["tipo"] == "lei" else "decidido"))
            alcance = f'<p class="acao-decisao__quem">{self.siglas(d["inst"])}</p>'
        else:
            proprios = d.get("publicos", publicos)
            atributo = f'data-publicos="{" ".join(proprios)}"'
            topo = etiqueta(d["situacao"]) if "situacao" in d else ""
            alcance = f'<p class="acao-decisao__quem">Só para {nomes_carreiras(proprios)}</p>' if proprios != publicos else ""
        links = [link]
        if "noticia" in d:
            texto = d.get("rotuloNoticia", "Ler a notícia do STF")
            links.append(link_externo(f"https://noticias.stf.jus.br/postsnoticias/{d['noticia']}/", texto, f"{texto}: {d['titulo']}"))
        pe = " · ".join(parte for parte in (d.get("processo", ""), datas(d)) if parte)
        return (
            f'<article class="acao-decisao" id="{ancora(d)}" {atributo}>'
            f'<p class="acao-decisao__fonte"><span>{escape(rotulo)}</span>{topo}</p>'
            f'<h{nivel}>{escape(d["titulo"])}</h{nivel}>{alcance}<p>{escape(d["texto"])}</p>'
            + (f'<p class="acao-decisao__dados">{escape(pe)}</p>' if pe else "")
            + f'<p class="acao-decisao__links">{"".join(links)}</p></article>'
        )

    def cartoes(self, decisoes: list[dict], nivel: int, publicos: list[str] | None = None) -> str:
        """Grade de cartões; quando há grupos (como nas etapas do concurso), cada um ganha seu título."""
        saida, grupo = [], None
        for d in decisoes:
            if d.get("grupo") != grupo:
                grupo = d["grupo"]
                saida.append(f'<h5 class="acao-grupo">{escape(grupo)}</h5>')
            saida.append(self.cartao(d, nivel, publicos))
        return f'<div class="acao-grade">{"".join(saida)}</div>' if saida else ""

    @staticmethod
    def bloco(titulo: str, itens: list[str], nivel: int, nome: str = "") -> str:
        dado = f' data-lista="{nome}"' if nome else ""
        return f'<div class="acao-bloco"{dado}><h{nivel}>{titulo}</h{nivel}><ul>{"".join(itens)}</ul></div>' if itens else ""

    @staticmethod
    def tema_local(item: dict) -> str:
        chave = "inst" if "inst" in item else "publicos"
        atributo = f' data-{chave}="{" ".join(item[chave])}"' if chave in item else ""
        link = link_externo(link_tema(item["tema"]), "Tema " + str(item["tema"]))
        return f'<li{atributo}>{link}: {escape(item["texto"])}</li>'

    # ---------------------------------------------------------------- blocos da página
    def corporacoes(self) -> str:
        saida = []
        for uf, nome in sorted(UFS.items(), key=lambda par: (par[0] != "BR", par[1])):
            itens = [i for i in self.inst.values() if i["uf"] == uf]
            opcoes = "".join(
                f'<option value="{i["id"]}" data-sigla="{escape(i["sigla"])}" data-nome="{escape(i["nome"])}" '
                f'data-carreira="{carreira(i["id"])}" data-brasao="{self.brasoes[i["id"]]}">{escape(i["sigla"])} · {escape(i["nome"])}</option>'
                for i in itens)
            saida.append(f'<optgroup label="{"Federais" if uf == "BR" else nome}">{opcoes}</optgroup>')
        return "\n".join(saida)

    def todas(self) -> list[dict]:
        return [d for grupo in self.dados["assuntos"] + self.dados["estados"] for d in grupo["decisoes"]]

    def numeros(self) -> str:
        decisoes = self.todas()
        numeros = [
            (len(decisoes), "decisões e leis explicadas"),
            (len(self.dados["assuntos"]), "assuntos com resposta curta"),
            (sum(d.get("situacao") in ("pendente", "provisorio") for d in decisoes), "ainda sem decisão final"),
            (len(self.inst), "corporações na consulta"),
        ]
        return "".join(f'<div class="usp-stat"><strong>{valor}</strong><span>{texto}</span></div>' for valor, texto in numeros)

    def novidades(self) -> str:
        limite = (self.revisado - timedelta(days=DIAS_DE_NOVIDADE)).isoformat()
        itens = []
        for grupo in self.dados["assuntos"] + self.dados["estados"]:
            for d in grupo["decisoes"]:
                if d.get("novidade", {}).get("em", "") < limite:
                    continue
                if "inst" in d:
                    ufs = [nome for uf, nome in UFS.items() if any(self.inst[i]["uf"] == uf for i in d["inst"])]
                    onde = f'{lista(ufs)} · {nomes_carreiras({carreira(i) for i in d["inst"]})}'
                else:
                    publicos = d.get("publicos", grupo["publicos"])
                    onde = "Todo o Brasil" + ("" if len(publicos) == len(CARREIRAS) else f" · {nomes_carreiras(publicos)}")
                em = d["novidade"]["em"]
                itens.append((em, f'<li><time datetime="{em}">{data_br(em)}</time><div><strong>{onde}</strong>'
                                  f'<p>{escape(d["novidade"]["texto"])} <a href="#{ancora(d)}" aria-label="Entender: {escape(d["titulo"])}">Entender</a></p></div></li>'))
        itens = [html for _, html in sorted(itens, key=lambda par: par[0], reverse=True)]
        resto = itens[NOVIDADES_ABERTAS:]
        return (
            f'<ol class="acao-novidades">{"".join(itens[:NOVIDADES_ABERTAS])}</ol>'
            + (f'<details class="acao-mais"><summary>Ver mais {len(resto)} mudanças de {self.revisado.year}</summary>'
               f'<ol class="acao-novidades">{"".join(resto)}</ol></details>' if resto else "")
        )

    def serie(self, nome: str) -> str:
        itens = [f'<li><a href="#{ancora(d)}"><strong>{UFS[uf]}</strong> {escape(d["titulo"])}</a></li>'
                 for uf in UFS for d in self.estados[uf]["decisoes"] if d.get("serie") == nome]
        return f'<ul class="acao-serie">{"".join(itens)}</ul>'

    def assunto(self, a: dict) -> str:
        publicos = a["publicos"]
        blocos = [
            self.bloco("O que conferir no seu caso", [f"<li>{escape(item)}</li>" for item in a.get("conferir", [])], 5),
            self.bloco("O STF deixou para a Justiça do estado", [self.tema_local(item) for item in a.get("dependeDaLei", [])], 5),
            self.bloco("Veja também", [f'<li><a href="#{alvo}">{escape(self.titulos[alvo])}</a></li>' for alvo in a.get("vejaTambem", [])], 5),
        ]
        return (
            f'<details class="acao-assunto" id="{a["id"]}" data-publicos="{" ".join(publicos)}">'
            f'<summary>{etiqueta(a["situacao"])}<h4>{escape(a["titulo"])}</h4>'
            f'<span class="acao-assunto__resposta">{escape(a["resposta"])}</span></summary>'
            '<div class="acao-assunto__corpo">'
            + (f'<p class="acao-introducao">{escape(a["introducao"])}</p>' if "introducao" in a else "")
            + (self.serie(a["serie"]) if "serie" in a else "")
            + self.cartoes(a["decisoes"], 5, publicos)
            + (f'<p class="acao-cuidado"><strong>Cuidado:</strong> {escape(a["cuidado"])}</p>' if "cuidado" in a else "")
            + f'<div class="acao-blocos">{"".join(blocos)}</div></div></details>'
        )

    def assuntos(self) -> str:
        saida = []
        for familia in self.dados["familias"]:
            assuntos = "\n".join(self.assunto(a) for a in self.dados["assuntos"] if a["familia"] == familia["id"])
            saida.append(f'<div class="acao-familia" id="familia-{familia["id"]}"><h3>{escape(familia["titulo"])}</h3>'
                         f'<p>{escape(familia["resumo"])}</p>\n{assuntos}\n</div>')
        return "\n".join(saida)

    def estado(self, uf: str) -> str:
        estado = self.estados[uf]
        daqui = [i for i in self.inst.values() if i["uf"] == uf]
        de_fora = [d for outro in self.dados["estados"] if outro["uf"] != uf for d in outro["decisoes"]
                   if {i["id"] for i in daqui} & set(d["inst"])]
        total = len(estado["decisoes"]) + len(de_fora)
        blocos = [
            self.bloco("Também vale aqui", [f'<li><a href="#{ancora(d)}">{escape(d["titulo"])}</a></li>' for d in de_fora], 4),
            self.bloco("O STF deixou para a Justiça do estado", [self.tema_local(item) for item in estado.get("dependeDaLei", [])], 4, "lei-local"),
            self.bloco("Leis para consultar", [
                f'<li id="{norma["id"]}" data-inst="{" ".join(norma["inst"])}">{link_externo(norma["link"], norma["norma"])}: {escape(norma["texto"])}</li>'
                for norma in estado.get("leis", [])], 4, "leis"),
            self.bloco("Salário e lei em vigor", [
                f'<li><a href="remuneracao.html?inst={i["id"]}">Tabela da {escape(i["sigla"])}</a></li>' for i in daqui], 4),
        ]
        return (
            f'<details class="acao-uf" id="uf-{uf.lower()}"><summary><h3>{UFS[uf]}</h3>'
            f'<span>{total} {"decisão" if total == 1 else "decisões"}</span></summary><div class="acao-uf__corpo">'
            f'{self.cartoes(estado["decisoes"], 4)}<div class="acao-blocos">{"".join(blocos)}</div></div></details>'
        )

    def por_estado(self) -> str:
        return "\n".join(self.estado(uf) for uf in UFS)

    # ---------------------------------------------------------------- montagem
    def montar(self, html: str) -> str:
        blocos = {
            "CORPORACOES": self.corporacoes(),
            "REVISAO": f'<time datetime="{self.revisado}">{data_br(str(self.revisado))}</time>',
            "NUMEROS": self.numeros(),
            "NOVIDADES": self.novidades(),
            "ASSUNTOS": self.assuntos(),
            "ESTADOS": self.por_estado(),
        }
        for nome, conteudo in blocos.items():
            html, trocas = re.subn(rf"(<!-- ACOES_{nome}:INICIO -->).*?(<!-- ACOES_{nome}:FIM -->)",
                                   lambda m: f"{m[1]}{conteudo}{m[2]}", html, flags=re.DOTALL)
            if trocas != 1:
                raise SystemExit(f"acoes-judiciais.html: bloco ACOES_{nome} deve aparecer uma vez (apareceu {trocas})")
        return re.sub(r'"dateModified":"[^"]*"', f'"dateModified":"{self.revisado}"', html)


def main() -> int:
    atual = PAGINA.read_text(encoding="utf-8")
    nova = Pagina().montar(atual)
    if "--check" in sys.argv[1:]:
        if nova != atual:
            print("ERRO: acoes-judiciais.html difere de data/acoes-judiciais.json. Rode python scripts/build-acoes.py", file=sys.stderr)
            return 1
        print("OK: acoes-judiciais.html confere com data/acoes-judiciais.json.")
        return 0
    PAGINA.write_text(nova, encoding="utf-8")
    return subprocess.run([sys.executable, str(ROOT / "scripts/build-static-pages.py"), "--sync", "acoes-judiciais"], check=False).returncode


if __name__ == "__main__":
    raise SystemExit(main())
