import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { HTTPException } from 'hono/http-exception';
import type { AppEnv } from './env';
import type { Ctx } from './db/client';
import { withDb } from './middleware/auth';
import auth from './routes/auth';
import users from './routes/users';
import docs from './routes/documents';
import files from './routes/files';
import { dashboard, logs, notifications, jobs } from './routes/misc';

export function createApp(resolveCtx: (env: AppEnv['Bindings']) => Promise<Ctx>) {
  const app = new Hono<AppEnv>();

  app.use('*', (c, next) => {
    const allowed = (c.env.CORS_ORIGIN ?? '*').split(',').map((s) => s.trim());
    return cors({
      origin: (origin) => (allowed.includes('*') ? '*' : allowed.includes(origin) ? origin : null),
      allowHeaders: ['Authorization', 'Content-Type'],
      allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      maxAge: 86400,
    })(c, next);
  });

  app.get('/health', (c) => c.json({ ok: true }));

  app.use('/api/*', withDb(resolveCtx));
  app.route('/api/auth', auth);
  app.route('/api/users', users);
  app.route('/api/documents', docs);
  app.route('/api/files', files);
  app.route('/api/dashboard', dashboard);
  app.route('/api/logs', logs);
  app.route('/api/notifications', notifications);
  app.route('/api/jobs', jobs);

  app.notFound((c) => c.json({ error: 'Endpoint tidak ditemukan' }, 404));
  app.onError((err, c) => {
    if (err instanceof HTTPException) return c.json({ error: err.message }, err.status);
    console.error(err);
    return c.json({ error: 'Terjadi kesalahan pada server' }, 500);
  });
  return app;
}
