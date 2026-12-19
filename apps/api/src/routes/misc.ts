import { Hono } from 'hono';
import { and, asc, count, desc, eq, lte, ne } from 'drizzle-orm';
import { z } from 'zod';
import type { AppEnv } from '../env';
import { authenticate, requireRole } from '../middleware/auth';
import { ymd } from '../lib/util';
import { v } from '../lib/validate';
import { listNotifications, markAllRead, markRead, runExpiryScan, unreadCount } from '../services/events';

const num = (r: { n: unknown } | undefined) => Number(r?.n ?? 0);

export const dashboard = new Hono<AppEnv>();
dashboard.use('*', authenticate);
dashboard.get('/', async (c) => {
  const { db, t } = c.var.ctx;
  const byStatus = (s: 'Active' | 'Pending') =>
    db.select({ n: count() }).from(t.documents).where(eq(t.documents.status, s));
  const [[active], [pending], [users], categories, logs, expiring, alerts] = await Promise.all([
    byStatus('Active'),
    byStatus('Pending'),
    db.select({ n: count() }).from(t.users),
    db.select({ category: t.documents.category, n: count() }).from(t.documents)
      .where(ne(t.documents.status, 'Obsolete')).groupBy(t.documents.category),
    db.select().from(t.auditLogs).orderBy(desc(t.auditLogs.createdAt)).limit(4),
    db.select({ id: t.documents.id, number: t.documents.number, title: t.documents.title, version: t.documents.version, expiryDate: t.documents.expiryDate })
      .from(t.documents).where(and(eq(t.documents.status, 'Active'), lte(t.documents.expiryDate, ymd(30))))
      .orderBy(asc(t.documents.expiryDate)).limit(10),
    unreadCount(c.var.ctx, c.var.user),
  ]);
  return c.json({
    stats: { active: num(active), pending: num(pending), users: num(users), alerts },
    categories: categories.map((r) => ({ category: r.category, count: Number(r.n) })),
    recentLogs: logs,
    expiring,
  });
});

export const logs = new Hono<AppEnv>();
logs.use('*', authenticate);
logs.get('/', v('query', z.object({ limit: z.coerce.number().int().min(1).max(500).default(100) })), async (c) => {
  const { db, t } = c.var.ctx;
  return c.json(await db.select().from(t.auditLogs).orderBy(desc(t.auditLogs.createdAt)).limit(c.req.valid('query').limit));
});

export const notifications = new Hono<AppEnv>();
notifications.use('*', authenticate);
notifications.get('/', async (c) => c.json(await listNotifications(c.var.ctx, c.var.user)));
notifications.post('/read-all', async (c) => {
  await markAllRead(c.var.ctx, c.var.user);
  return c.json({ ok: true });
});
notifications.post('/:id/read', async (c) => {
  await markRead(c.var.ctx, c.var.user, [c.req.param('id')]);
  return c.json({ ok: true });
});

export const jobs = new Hono<AppEnv>();
jobs.use('*', authenticate, requireRole('Admin'));
jobs.post('/expiry-scan', async (c) => c.json(await runExpiryScan(c.var.ctx)));
