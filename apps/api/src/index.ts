import { createApp } from './app';
import { getCtx } from './db/client';
import type { Env } from './env';
import { runExpiryScan } from './services/events';

const app = createApp(getCtx);

export default {
  fetch: app.fetch,
  // Cron Trigger (lihat wrangler.toml): buat notifikasi dokumen kedaluwarsa tiap hari.
  scheduled(_event, env, ctx) {
    ctx.waitUntil(getCtx(env).then(runExpiryScan));
  },
} satisfies ExportedHandler<Env>;
