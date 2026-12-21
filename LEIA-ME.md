# Livraria — demonstração CRIVO

Livraria fictícia feita para a vitrine de demos da CRIVO: loja com acervo em mapa, página do livro com a paleta da capa, carrinho e pedido com pagamento simulado, clube de leitura, eventos e painel do livreiro. Os livros são clássicos reais em domínio público (dados e fontes em `dados/acervo/`); a livraria, os leitores e os pedidos são inventados. Nada é cobrado e nenhuma mensagem real é enviada.

Escopo, pilha e decisões: `PILHA-E-FUNCIONALIDADES.md`, na pasta do projeto, fora deste repositório.

## Pilha
- Vite + React + TypeScript, CSS próprio com tokens; a paleta de cada livro entra como variáveis CSS.
- API em Hono (`motor/api.ts`), escrita uma vez:
  - no servidor: Cloudflare Worker + D1 (`worker/`);
  - na landing: o mesmo código no navegador, com o SQLite do sql.js imitando o D1 e os dados guardados no navegador do visitante.
- Busca com MiniSearch (sem acento e com tolerância a erro), igual nos dois lugares.
- Paletas por livro calculadas antes, no build (`scripts/`, com sharp e culori), e gravadas nos dados.
- Movimento: Motion, GSAP ScrollTrigger (heras na rolagem) e CSS; tudo com versão para movimento reduzido.
- Fontes Cinzel, Cormorant Garamond e EB Garamond (OFL), servidas pelo próprio site.

## Rodar
```
npm install
npm run dev        # http://localhost:5182
npm run typecheck
npm run lint
npm test
npm run build
```

## Publicar
Ainda não publicado. Criar o banco D1 na Cloudflare e publicar exigem o sim do responsável.
