// Menjalankan API di Node (mis. dengan Supabase). Untuk D1 gunakan `wrangler dev`.
import { serve } from '@hono/node-server';
import { createApp } from './app';
import { getCtx } from './db/client';
import type { Env } from './env';

const app = createApp(getCtx);
const port = Number(process.env.PORT ?? 8787);
serve({ fetch: (req) => app.fetch(req, process.env as unknown as Env), port });
console.log(`DocuFlow API (Node) di http://localhost:${port}`);
