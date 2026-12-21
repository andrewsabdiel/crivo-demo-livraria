# Demo Livraria — instruções para agentes

## Disco E: (regra da CRIVO)

Tudo deste projeto acontece no disco E:, dentro de `E:\MEUS PROJETOS\CRIVO`: código, clones, worktrees, imagens, downloads, renders, prévias, relatórios, logs e temporários. Nada no C: nem em outro disco.

- Temporários dos agentes: `E:\MEUS PROJETOS\CRIVO\.runtime\<agente>-AAAA-MM-DD\`.
- Caches e pasta temporária das ferramentas: `E:\CRIVO-LOCAL` (`TEMP`/`TMP` = `E:\CRIVO-LOCAL\tmp`, `npm_config_cache` = `E:\CRIVO-LOCAL\cache\npm`, `BUN_INSTALL_CACHE_DIR` = `E:\CRIVO-LOCAL\cache\bun`, `PIP_CACHE_DIR` = `E:\CRIVO-LOCAL\cache\pip`). Definir antes de instalar dependências, renderizar ou abrir navegador headless.
- Arquivo baixado pelo navegador: mover da pasta Downloads para a pasta do projeto.
- Ficam no C: só os programas instalados no sistema e a configuração dos próprios aplicativos.

Regra completa e demais regras da CRIVO: `E:\MEUS PROJETOS\CRIVO\AGENTS.md`, que vale junto com este arquivo e vence em caso de conflito.
