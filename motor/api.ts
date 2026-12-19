// API da demonstração da livraria. Escrita uma vez: roda no Worker (D1) e no navegador (sql.js imitando o D1).
import { Hono } from "hono";

type Env = { Bindings: { DB: D1Database } };

const app = new Hono<Env>().basePath("/api");

app.get("/saude", (c) => c.json({ ok: true }));

export default app;
