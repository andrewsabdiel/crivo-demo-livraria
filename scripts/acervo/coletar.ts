/**
 * Coleta os dados reais dos clássicos do acervo (todos em domínio público no Brasil).
 *
 * Lê `dados/acervo/lista.json` e consulta, para cada livro:
 * - Wikidata (CC0): obra, ano, idioma e país de origem, autores com nascimento, morte e retrato;
 * - Wikimedia Commons: licença e endereço de cada retrato;
 * - catálogo do Projeto Gutenberg (domínio público): texto em português e no idioma original;
 * - Open Library (dados CC0): número de edições, páginas e assuntos.
 *
 * Grava `dados/acervo/coletado.json` e `dados/acervo/RELATORIO-COLETA.md`.
 * Rodar dentro de `codigo/`: node scripts/acervo/coletar.ts
 * O catálogo do Gutenberg (21 MB) fica guardado em `.cache/acervo/`, fora do Git.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

type Semente = {
  id: string;
  titulo: string;
  genero: string;
  autores: string[];
  buscaAutores?: string[];
  original?: string[];
  ano: number;
};

type Claim = { rank: string; mainsnak: { datavalue?: { value: unknown } } };
type Entidade = {
  id: string;
  labels?: Record<string, { value: string }>;
  descriptions?: Record<string, { value: string }>;
  claims?: Record<string, Claim[]>;
  sitelinks?: Record<string, { title: string }>;
};
type Sparql = { results: { bindings: Record<string, { value: string }>[] } };
type LinhaCatalogo = { id: number; tipo: string; titulo: string; idiomas: string[]; autores: string };
type DocOpenLibrary = {
  key: string;
  title: string;
  first_publish_year?: number;
  number_of_pages_median?: number;
  edition_count?: number;
  subject?: string[];
};

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const pasta = path.join(raiz, "dados", "acervo");
const UA = "BookstoreDemo/0.1 (catalog build script)";
const WD = "https://www.wikidata.org/w/api.php";
// Lei 9.610/98, art. 41: a obra cai em domínio público 70 anos depois de 1º de janeiro do ano seguinte à morte.
const anoAtual = new Date().getFullYear();
const ultimaMorteLivre = anoAtual - 71;

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

const ultimoPedido = new Map<string, number>();

/** Busca JSON com intervalo mínimo por servidor (Wikimedia limita robôs) e novas tentativas que respeitam o Retry-After. */
async function busca<T>(url: string, tentativas = 6): Promise<T> {
  const host = new URL(url).host;
  const intervalo = /wiki(data|media)\.org$/.test(host) ? 1200 : 300;
  for (let i = 0; ; i++) {
    const falta = (ultimoPedido.get(host) ?? 0) + intervalo - Date.now();
    if (falta > 0) await espera(falta);
    ultimoPedido.set(host, Date.now());
    let pausa = 3000 * 2 ** i;
    try {
      const r = await fetch(url, {
        headers: { "User-Agent": UA, Accept: "application/sparql-results+json, application/json" },
        signal: AbortSignal.timeout(45000),
      });
      if (r.ok) {
        const dados = (await r.json()) as T & { error?: { info?: string } };
        if (!dados.error) return dados;
        if (i >= tentativas - 1) throw new Error(`erro da API (${dados.error.info ?? "sem detalhe"}) em ${url}`);
      } else {
        if (i >= tentativas - 1) throw new Error(`HTTP ${r.status} em ${url}`);
        const pedida = Number(r.headers.get("retry-after"));
        if (pedida > 0) pausa = Math.max(pausa, pedida * 1000);
      }
    } catch (erro) {
      if (i >= tentativas - 1) throw erro;
    }
    await espera(Math.min(pausa, 90000));
  }
}

const norm = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Aproxima a grafia antiga da atual (Posthumas → Postumas, Braz → Bras, Guarany → Guarani, Fluctuantes → Flutuantes). */
const grafia = (s: string) =>
  s
    .replace(/ph/g, "f")
    .replace(/th/g, "t")
    .replace(/y/g, "i")
    .replace(/ct/g, "t")
    .replace(/([bcdfglmnprst])\1/g, "$1")
    .replace(/z\b/g, "s");
const normTitulo = (s: string) => grafia(norm(s));

const palavras = (s: string) => new Set(normTitulo(s).split(" ").filter((p) => p.length > 2));

/** 3 = igual, 2,5 = um começa pelo outro, 2 = um contém o outro, 1 a 2 = palavras em comum, 0 = diferente. */
function parecido(a: string, b: string): number {
  const x = normTitulo(a);
  const y = normTitulo(b);
  if (!x || !y) return 0;
  if (x === y) return 3;
  if (x.startsWith(`${y} `) || y.startsWith(`${x} `)) return 2.5;
  if (` ${x} `.includes(` ${y} `) || ` ${y} `.includes(` ${x} `)) return 2;
  const A = palavras(a);
  const B = palavras(b);
  if (!A.size || !B.size) return 0;
  let comuns = 0;
  for (const p of A) if (B.has(p)) comuns++;
  const j = comuns / (A.size + B.size - comuns);
  return j >= 0.5 ? 1 + j : 0;
}

/** Compara sobrenomes pelas 5 primeiras letras (Dostoevsky x Dostoyevsky, Queirós x Queiroz). */
function mesmoAutor(nomeBusca: string, nomeFonte: string): boolean {
  const sobrenome = norm(nomeBusca).split(" ").pop() ?? "";
  const prefixo = sobrenome.slice(0, Math.min(5, sobrenome.length));
  return norm(nomeFonte).split(" ").some((p) => p.startsWith(prefixo));
}

const rotulo = (e: Entidade | undefined) => e?.labels?.pt?.value ?? e?.labels?.en?.value ?? e?.id ?? "";
const valores = (e: Entidade, p: string) =>
  (e.claims?.[p] ?? [])
    .filter((c) => c.rank !== "deprecated")
    .map((c) => c.mainsnak.datavalue?.value)
    .filter((v): v is NonNullable<unknown> => v != null);
const idsDe = (e: Entidade, p: string) => valores(e, p).map((v) => (v as { id: string }).id);
const anoDe = (v: unknown) => {
  const t = (v as { time?: string }).time;
  if (!t) return undefined;
  const ano = Number(t.slice(1).split("-")[0]);
  return t.startsWith("-") ? -ano : ano;
};
const menorAno = (e: Entidade, p: string) => {
  const anos = valores(e, p).map(anoDe).filter((a): a is number => a !== undefined);
  return anos.length ? Math.min(...anos) : undefined;
};

const cacheEntidades = new Map<string, Entidade>();
async function entidades(ids: string[]): Promise<Record<string, Entidade>> {
  const faltam = [...new Set(ids)].filter((id) => !cacheEntidades.has(id));
  for (let i = 0; i < faltam.length; i += 40) {
    const lote = faltam.slice(i, i + 40).join("|");
    const r = await busca<{ entities: Record<string, Entidade> }>(
      `${WD}?action=wbgetentities&format=json&ids=${lote}&props=labels|descriptions|claims|sitelinks&languages=pt|en`,
    );
    for (const [id, e] of Object.entries(r.entities)) cacheEntidades.set(id, e);
  }
  return Object.fromEntries(ids.map((id) => [id, cacheEntidades.get(id)]).filter((par) => par[1])) as Record<
    string,
    Entidade
  >;
}

const cacheAutores = new Map<string, Entidade | null>();
async function achaAutor(nome: string): Promise<Entidade | null> {
  if (cacheAutores.has(nome)) return cacheAutores.get(nome) ?? null;
  const r = await busca<{ search: { id: string }[] }>(
    `${WD}?action=wbsearchentities&format=json&language=pt&uselang=pt&type=item&limit=8&search=${encodeURIComponent(nome)}`,
  );
  const candidatos = r.search.map((s) => s.id);
  const ents = candidatos.length ? await entidades(candidatos) : {};
  const achado = candidatos.map((id) => ents[id]).find((e) => e && idsDe(e, "P31").includes("Q5")) ?? null;
  cacheAutores.set(nome, achado);
  return achado;
}

type ObraDoAutor = { id: string; nomes: string[]; ano?: number; links: number };
const cacheObras = new Map<string, ObraDoAutor[]>();
async function obrasDe(autor: string): Promise<ObraDoAutor[]> {
  const guardado = cacheObras.get(autor);
  if (guardado) return guardado;
  const consulta = `SELECT ?obra ?pt ?en ?titulo ?links (MIN(YEAR(?d)) AS ?ano) WHERE {
    ?obra wdt:P50 wd:${autor} .
    FILTER NOT EXISTS { ?obra wdt:P629 ?edicaoDe }
    OPTIONAL { ?obra rdfs:label ?pt FILTER(LANG(?pt) = "pt") }
    OPTIONAL { ?obra rdfs:label ?en FILTER(LANG(?en) = "en") }
    OPTIONAL { ?obra wdt:P1476 ?titulo }
    OPTIONAL { ?obra wdt:P577 ?d }
    ?obra wikibase:sitelinks ?links .
  } GROUP BY ?obra ?pt ?en ?titulo ?links`;
  const r = await busca<Sparql>(`https://query.wikidata.org/sparql?query=${encodeURIComponent(consulta)}`);
  const porId = new Map<string, ObraDoAutor>();
  for (const b of r.results.bindings) {
    const id = b.obra.value.split("/").pop() ?? "";
    const o = porId.get(id) ?? { id, nomes: [], links: Number(b.links.value) };
    for (const k of ["pt", "en", "titulo"]) if (b[k] && !o.nomes.includes(b[k].value)) o.nomes.push(b[k].value);
    if (b.ano) o.ano = Math.min(o.ano ?? Infinity, Number(b.ano.value));
    porId.set(id, o);
  }
  const lista = [...porId.values()];
  cacheObras.set(autor, lista);
  return lista;
}

function escolheObra(s: Semente, obras: ObraDoAutor[]) {
  const nomes = [s.titulo, ...(s.original ?? [])];
  let melhor: { obra: ObraDoAutor; nota: number } | null = null;
  for (const o of obras) {
    let nota = Math.max(0, ...o.nomes.flatMap((n) => nomes.map((m) => parecido(n, m))));
    if (!nota) continue;
    if (o.ano !== undefined && Math.abs(o.ano - s.ano) > 12) nota -= 1;
    nota += Math.min(o.links, 80) / 1000;
    if (!melhor || nota > melhor.nota) melhor = { obra: o, nota };
  }
  return melhor && melhor.nota >= 1.5 ? melhor : null;
}

async function retrato(arquivo: string) {
  type Resposta = {
    query: {
      pages: Record<
        string,
        {
          imageinfo?: {
            thumburl?: string;
            descriptionurl?: string;
            extmetadata?: Record<string, { value: string }>;
          }[];
        }
      >;
    };
  };
  const r = await busca<Resposta>(
    `https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=640&titles=${encodeURIComponent(`File:${arquivo}`)}`,
  );
  const info = Object.values(r.query.pages)[0]?.imageinfo?.[0];
  const meta = info?.extmetadata ?? {};
  const limpa = (s?: string) => s?.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  return {
    arquivo,
    pagina: info?.descriptionurl,
    imagem640: info?.thumburl,
    licenca: limpa(meta.LicenseShortName?.value),
    autoria: limpa(meta.Artist?.value),
    credito: limpa(meta.Credit?.value),
  };
}

/** Lê CSV com campos entre aspas que podem ter vírgulas e quebras de linha. */
function leCsv(texto: string): string[][] {
  const linhas: string[][] = [];
  let campo = "";
  let linha: string[] = [];
  let aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspas) {
      if (c !== '"') campo += c;
      else if (texto[i + 1] === '"') {
        campo += '"';
        i++;
      } else aspas = false;
    } else if (c === '"') aspas = true;
    else if (c === ",") {
      linha.push(campo);
      campo = "";
    } else if (c === "\n") {
      linha.push(campo);
      linhas.push(linha);
      linha = [];
      campo = "";
    } else if (c !== "\r") campo += c;
  }
  if (campo || linha.length) linhas.push([...linha, campo]);
  return linhas;
}

let catalogo: LinhaCatalogo[] | null = null;
async function catalogoGutenberg(): Promise<LinhaCatalogo[]> {
  if (catalogo) return catalogo;
  const arquivo = path.join(raiz, ".cache", "acervo", "pg_catalog.csv");
  let texto: string;
  try {
    texto = await readFile(arquivo, "utf8");
  } catch {
    console.log("Baixando o catálogo do Projeto Gutenberg (21 MB)…");
    const r = await fetch("https://www.gutenberg.org/cache/epub/feeds/pg_catalog.csv", {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(300000),
    });
    if (!r.ok) throw new Error(`catálogo do Gutenberg: HTTP ${r.status}`);
    texto = await r.text();
    await mkdir(path.dirname(arquivo), { recursive: true });
    await writeFile(arquivo, texto);
  }
  const [cabeca, ...linhas] = leCsv(texto);
  const [cId, cTipo, cTitulo, cIdioma, cAutores] = ["Text#", "Type", "Title", "Language", "Authors"].map((n) =>
    cabeca.indexOf(n),
  );
  catalogo = linhas
    .filter((l) => l.length > cAutores)
    .map((l) => ({
      id: Number(l[cId]),
      tipo: l[cTipo],
      titulo: l[cTitulo].replace(/\s+/g, " "),
      idiomas: l[cIdioma].split(/;\s*/),
      autores: l[cAutores],
    }));
  return catalogo;
}

async function gutenberg(s: Semente, sobrenomes: string[]) {
  const titulos = [s.titulo, ...(s.original ?? [])];
  const temPt = (l: LinhaCatalogo) => Number(l.idiomas.includes("pt"));
  return (await catalogoGutenberg())
    .filter((l) => l.tipo === "Text" && sobrenomes.some((n) => mesmoAutor(n, l.autores)))
    .map((l) => ({ l, nota: Math.max(...titulos.map((t) => parecido(t, l.titulo.split(/[:;]/)[0]))) }))
    .filter((x) => x.nota >= 1.5)
    .sort((a, b) => temPt(b.l) - temPt(a.l) || b.nota - a.nota || a.l.id - b.l.id)
    .slice(0, 5)
    .map(({ l }) => ({
      id: l.id,
      titulo: l.titulo,
      idioma: l.idiomas.join(","),
      autores: l.autores,
      pagina: `https://www.gutenberg.org/ebooks/${l.id}`,
      texto: `https://www.gutenberg.org/ebooks/${l.id}.txt.utf-8`,
    }));
}

async function openLibrary(s: Semente, sobrenome: string) {
  const titulos = [...(s.original ?? []), s.titulo];
  for (const t of titulos) {
    const url = `https://openlibrary.org/search.json?title=${encodeURIComponent(t)}&author=${encodeURIComponent(sobrenome)}&fields=key,title,first_publish_year,number_of_pages_median,edition_count,subject&limit=5`;
    const r = await busca<{ docs: DocOpenLibrary[] }>(url).catch(() => ({ docs: [] as DocOpenLibrary[] }));
    const doc = r.docs
      .filter((d) => parecido(d.title, t) >= 2)
      .sort((a, b) => (b.edition_count ?? 0) - (a.edition_count ?? 0))[0];
    if (doc)
      return {
        chave: doc.key,
        endereco: `https://openlibrary.org${doc.key}`,
        titulo: doc.title,
        primeiraEdicao: doc.first_publish_year,
        edicoes: doc.edition_count,
        paginasMediana: doc.number_of_pages_median,
        assuntos: (doc.subject ?? []).slice(0, 10),
      };
  }
  return null;
}

async function coletaLivro(s: Semente) {
  const revisar: string[] = [];
  const nomesBusca = s.buscaAutores ?? s.autores;
  const autores = [];
  for (const [i, nome] of nomesBusca.entries()) {
    const e = await achaAutor(nome);
    if (!e) {
      revisar.push(`autor não encontrado no Wikidata: ${nome}`);
      autores.push({ nome: s.autores[i] ?? nome, wikidata: null });
      continue;
    }
    const lugares = await entidades([...idsDe(e, "P27"), ...idsDe(e, "P19")]);
    const arquivoRetrato = valores(e, "P18")[0] as string | undefined;
    const morte = menorAno(e, "P570");
    autores.push({
      nome: s.autores[i] ?? nome,
      nomeWikidata: rotulo(e),
      wikidata: e.id,
      descricao: e.descriptions?.pt?.value ?? e.descriptions?.en?.value,
      nascimento: menorAno(e, "P569"),
      morte,
      naturalidade: idsDe(e, "P19").map((id) => rotulo(lugares[id]))[0],
      nacionalidade: idsDe(e, "P27").map((id) => rotulo(lugares[id])),
      wikipedia: e.sitelinks?.ptwiki?.title ?? null,
      retrato: arquivoRetrato ? await retrato(arquivoRetrato) : null,
    });
    if (morte === undefined) revisar.push(`sem ano de morte: ${nome}`);
    if (!arquivoRetrato) revisar.push(`sem retrato: ${nome}`);
  }

  const primeiro = autores.find((a) => a.wikidata);
  let obra = null;
  if (primeiro?.wikidata) {
    const escolha = escolheObra(s, await obrasDe(primeiro.wikidata));
    if (!escolha) revisar.push("obra não encontrada entre as obras do autor no Wikidata");
    else {
      const e = (await entidades([escolha.obra.id]))[escolha.obra.id];
      const ref = await entidades([...idsDe(e, "P407"), ...idsDe(e, "P495"), ...idsDe(e, "P136"), ...idsDe(e, "P31")]);
      const tituloOriginal = valores(e, "P1476")[0] as { text: string; language: string } | undefined;
      const ano = menorAno(e, "P577");
      obra = {
        wikidata: e.id,
        nomeWikidata: rotulo(e),
        tituloOriginal: tituloOriginal?.text ?? null,
        idiomaOriginal: idsDe(e, "P407").map((id) => rotulo(ref[id])),
        paisDeOrigem: idsDe(e, "P495").map((id) => rotulo(ref[id])),
        tipo: idsDe(e, "P31").map((id) => rotulo(ref[id])),
        generosWikidata: idsDe(e, "P136").map((id) => rotulo(ref[id])),
        ano: ano ?? null,
        wikipediaPt: e.sitelinks?.ptwiki?.title ?? null,
        wikipediaEn: e.sitelinks?.enwiki?.title ?? null,
        nota: Number(escolha.nota.toFixed(3)),
      };
      if (escolha.nota < 2) revisar.push(`título só parecido (${obra.nomeWikidata})`);
      if (ano !== undefined && Math.abs(ano - s.ano) > 3) revisar.push(`ano diferente: lista ${s.ano}, Wikidata ${ano}`);
    }
  }

  const sobrenomes = nomesBusca;
  const textos = await gutenberg(s, sobrenomes);
  if (!textos.some((t) => t.idioma.split(",").includes("pt"))) revisar.push("sem texto em português no Gutenberg");
  if (!textos.length) revisar.push("sem texto no Gutenberg");
  const ol = await openLibrary(s, norm(nomesBusca[0]).split(" ").pop() ?? "");
  if (!ol) revisar.push("não achado na Open Library");

  const mortes = autores.map((a) => ("morte" in a ? a.morte : undefined));
  const livre = mortes.every((m) => m !== undefined && m <= ultimaMorteLivre);
  if (!livre) revisar.push("domínio público não confirmado");

  return {
    id: s.id,
    titulo: s.titulo,
    genero: s.genero,
    anoLista: s.ano,
    autores,
    obra,
    gutenberg: textos,
    openLibrary: ol,
    dominioPublicoBrasil: {
      livre,
      regra: `Lei 9.610/98, art. 41: livre em ${anoAtual} quando todos os autores morreram até ${ultimaMorteLivre}.`,
    },
    revisar,
  };
}

async function principal() {
  const lista = JSON.parse(await readFile(path.join(pasta, "lista.json"), "utf8")) as Semente[];
  const saida = [];
  for (const [i, s] of lista.entries()) {
    process.stdout.write(`[${i + 1}/${lista.length}] ${s.titulo}… `);
    try {
      const livro = await coletaLivro(s);
      saida.push(livro);
      console.log(livro.revisar.length ? `revisar: ${livro.revisar.join("; ")}` : "ok");
    } catch (erro) {
      console.log(`ERRO: ${(erro as Error).message}`);
      saida.push({ id: s.id, titulo: s.titulo, genero: s.genero, erro: (erro as Error).message, revisar: ["coleta falhou"] });
    }
  }

  const coletadoEm = new Date().toISOString().slice(0, 10);
  await writeFile(
    path.join(pasta, "coletado.json"),
    `${JSON.stringify({ coletadoEm, fontes: ["Wikidata (CC0)", "Wikimedia Commons", "Projeto Gutenberg (catálogo)", "Open Library (CC0)"], livros: saida }, null, 2)}\n`,
  );

  const linhas = [
    "# Relatório da coleta do acervo",
    "",
    `Coletado em ${coletadoEm} por \`scripts/acervo/coletar.ts\`. Os dados completos estão em \`coletado.json\`.`,
    "",
    "| Livro | Obra no Wikidata | Ano | Autores (morte) | Domínio público | Gutenberg | Open Library | Revisar |",
    "|---|---|---|---|---|---|---|---|",
  ];
  for (const l of saida) {
    if (!("autores" in l)) {
      linhas.push(`| ${l.titulo} | — | — | — | — | — | — | ${l.revisar.join("; ")} |`);
      continue;
    }
    const autores = l.autores.map((a) => `${a.nome} (${"morte" in a ? (a.morte ?? "?") : "?"})`).join(", ");
    const obra = l.obra ? `[${l.obra.wikidata}](https://www.wikidata.org/wiki/${l.obra.wikidata}) ${l.obra.nomeWikidata}` : "—";
    const ano = `${l.anoLista}${l.obra?.ano && l.obra.ano !== l.anoLista ? ` / ${l.obra.ano}` : ""}`;
    const gut = l.gutenberg.map((g) => `${g.id} (${g.idioma})`).join(", ") || "—";
    const ol = l.openLibrary ? `${l.openLibrary.edicoes ?? "?"} edições` : "—";
    linhas.push(
      `| ${l.titulo} | ${obra} | ${ano} | ${autores} | ${l.dominioPublicoBrasil.livre ? "sim" : "**não confirmado**"} | ${gut} | ${ol} | ${l.revisar.join("; ") || "—"} |`,
    );
  }
  const pendentes = saida.filter((l) => l.revisar.length).length;
  linhas.push("", `${saida.length} livros, ${pendentes} com algum ponto para revisar.`, "");
  await writeFile(path.join(pasta, "RELATORIO-COLETA.md"), linhas.join("\n"));
  console.log(`\nPronto: ${saida.length} livros, ${pendentes} com pontos para revisar.`);
}

await principal();
