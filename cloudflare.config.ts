// Configuração do Worker para o plugin da Cloudflare no Vite (mesmo formato da demo da academia).
// O banco D1 "livraria" é local em desenvolvimento. Criar o banco na Cloudflare e publicar: só com o sim do responsável.
import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "demo-livraria",
    compatibilityDate: "2026-12-01",
    entrypoint: "./worker/index.ts",
    observability: { enabled: true },
    assets: { notFoundHandling: "single-page-application", runWorkerFirst: ["/api/*"] },
    env: { DB: bindings.d1({ name: "livraria" }) },
  },
});
