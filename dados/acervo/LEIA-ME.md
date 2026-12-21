# Acervo da livraria

Decisão do responsável em 21/12/2026: o acervo da demo é feito de **clássicos reais em domínio público**. A livraria, os livreiros, os leitores, os preços, o estoque e os pedidos continuam fictícios. As capas são montadas com pinturas e gravuras de acervos abertos (CC0) e a tipografia da loja.

## Arquivos

| Arquivo | O que é | Quem escreve |
|---|---|---|
| `lista.json` | Os 42 livros escolhidos, 7 por gênero, com título em português, autores, gênero e ano | À mão |
| `coletado.json` | Tudo o que as fontes devolveram para cada livro | `scripts/acervo/coletar.ts` |
| `RELATORIO-COLETA.md` | Tabela para conferir cada livro e os pontos a revisar | `scripts/acervo/coletar.ts` |

Para refazer a coleta, rode dentro de `codigo/`: `node scripts/acervo/coletar.ts`. O script não usa dependência nova (só `fetch` do Node). O catálogo do Gutenberg (21 MB) é baixado uma vez para `.cache/acervo/`, que fica fora do Git. O Gutendex, que seria a busca pronta, não respondia (mais de 60 segundos) em 21/12/2026.

## Fontes e licenças

| Fonte | O que dá | Licença |
|---|---|---|
| [Wikidata](https://www.wikidata.org/) | Obra, ano, idioma e país de origem; autores com nascimento, morte, naturalidade e retrato | CC0, uso livre sem crédito |
| [Wikimedia Commons](https://commons.wikimedia.org/) | Retrato de cada autor | Varia por arquivo. A licença e a autoria de cada retrato ficam em `coletado.json`; só entram na loja os retratos em domínio público ou CC0, ou com o crédito pedido |
| [Projeto Gutenberg](https://www.gutenberg.org/), pelo catálogo `pg_catalog.csv` | Texto integral, para a aba "Trecho" | Textos em domínio público. A loja não cita a marca "Project Gutenberg" junto do texto, porque o uso da marca tem regras próprias; o trecho entra sem o cabeçalho do Gutenberg |
| [Open Library](https://openlibrary.org/) | Número de edições, páginas e assuntos | Dados CC0. As capas da Open Library são das editoras e **não** são usadas |
| [The Met, Open Access](https://www.metmuseum.org/about-the-met/policies-and-documents/open-access) | Pinturas e gravuras para montar as capas | CC0 |

A Google Books ficou de fora: pede chave de projeto no Google Cloud (sem ela a cota é zero), e as sinopses que ela devolve são das editoras.

## Regra de domínio público

Lei 9.610/98, art. 41: a obra fica livre 70 anos depois de 1º de janeiro do ano seguinte à morte do autor. Em 2026, entram os autores que morreram até 1955. Com mais de um autor, vale a morte mais recente.

Cuidados que continuam valendo:
- **Traduções têm direito próprio.** O texto de um livro estrangeiro só entra numa tradução antiga também livre (tradutor morto até 1955) ou numa tradução feita para a demo.
- **Sinopses são escritas para a demo.** Fatos sobre a obra são livres, mas o texto da Wikipédia (CC BY-SA) e as sinopses de editoras não são copiados.
- **Nenhuma capa de editora.** As edições mostradas são da própria livraria fictícia.

## Conferência da coleta de 21/12/2026

- **Obras:** as 42 batem pelo título exato com a obra certa no Wikidata (nenhuma por semelhança) e todas estão em domínio público no Brasil.
- **Retratos:** os 43 autores têm retrato. Só o de Lima Barreto não está em domínio público: é CC BY-SA 3.0 (autoria "Andrevruas" no Commons). Na loja, ele só entra com crédito e a mesma licença, ou trocado por outro retrato antigo.
- **Texto em português no Gutenberg (9):** Dom Casmurro, Memórias Póstumas de Brás Cubas, Os Maias, O Cortiço, Triste Fim de Policarpo Quaresma, Amor de Perdição, Os Lusíadas, As Minas de Salomão (tradução de Eça de Queirós, também livre) e O Guarani. Vários estão na grafia antiga ("Braz Cubas", "Guarany"); o trecho da loja passa para a grafia atual.
- **Só no idioma original (22):** os estrangeiros. O trecho em português será uma tradução feita para a demo.
- **Sem texto no Gutenberg (11):** Macunaíma, A Busca Onírica por Kadath, Os Crimes da Rua Morgue, O Mistério da Estrada de Sintra, Senhora, A Moreninha, Mensagem, Eu, Charneca em Flor, Broquéis e Espumas Flutuantes. Os de língua portuguesa devem estar no [Wikisource em português](https://pt.wikisource.org/) (próxima fonte a consultar); Poe está nos volumes "The Works of Edgar Allan Poe" do Gutenberg; Lovecraft, no Wikisource em inglês.
- **Rótulos:** o Wikidata devolveu Jane Austen e Camões sem nome (só o código). A loja usa os nomes de `lista.json`, então isso não aparece para o visitante.
