import { and, desc, eq, isNull, or, lte, count, inArray } from 'drizzle-orm';
import type { Ctx } from '../db/client';
import type { NotifType } from '../db/constants';
import type { AuthUser } from '../env';
import { daysBetween, nowIso, uuid, ymd } from '../lib/util';

export async function audit({ db, t }: Ctx, user: Pick<AuthUser, 'id' | 'name'>, action: string, detail: string) {
  await db.insert(t.auditLogs).values({ id: uuid(), action, detail, userId: user.id, userName: user.name, createdAt: nowIso() });
}

export async function notify(
  { db, t }: Ctx,
  n: { type: NotifType; title: string; description: string; audience?: string; dedupeKey?: string },
) {
  const rows = await db
    .insert(t.notifications)
    .values({ id: uuid(), audience: 'all', createdAt: nowIso(), ...n })
    .onConflictDoNothing()
    .returning({ id: t.notifications.id });
  return rows.length;
}

/** Filter notifikasi yang boleh dilihat user. */
function visibleTo({ t }: Ctx, u: AuthUser) {
  const reviewer = u.role === 'Admin' || u.role === 'Approver';
  return or(
    eq(t.notifications.audience, 'all'),
    eq(t.notifications.audience, `user:${u.id}`),
    reviewer ? eq(t.notifications.audience, 'reviewers') : undefined,
  );
}

export async function listNotifications(ctx: Ctx, u: AuthUser, limit = 100) {
  const { db, t } = ctx;
  const rows = await db
    .select({ n: t.notifications, readAt: t.notificationReads.readAt })
    .from(t.notifications)
    .leftJoin(
      t.notificationReads,
      and(eq(t.notificationReads.notificationId, t.notifications.id), eq(t.notificationReads.userId, u.id)),
    )
    .where(visibleTo(ctx, u))
    .orderBy(desc(t.notifications.createdAt))
    .limit(limit);
  return rows.map(({ n, readAt }) => ({
    id: n.id, type: n.type, title: n.title, description: n.description, createdAt: n.createdAt, read: readAt != null,
  }));
}

export async function unreadCount(ctx: Ctx, u: AuthUser) {
  const { db, t } = ctx;
  const [r] = await db
    .select({ n: count() })
    .from(t.notifications)
    .leftJoin(
      t.notificationReads,
      and(eq(t.notificationReads.notificationId, t.notifications.id), eq(t.notificationReads.userId, u.id)),
    )
    .where(and(visibleTo(ctx, u), isNull(t.notificationReads.readAt)));
  return Number(r?.n ?? 0);
}

export async function markRead(ctx: Ctx, u: AuthUser, ids: string[]) {
  const { db, t } = ctx;
  if (!ids.length) return;
  const ok = await db
    .select({ id: t.notifications.id })
    .from(t.notifications)
    .where(and(inArray(t.notifications.id, ids), visibleTo(ctx, u)));
  const readAt = nowIso();
  for (let i = 0; i < ok.length; i += 25) {
    const chunk = ok.slice(i, i + 25).map((r) => ({ notificationId: r.id, userId: u.id, readAt }));
    await db.insert(t.notificationReads).values(chunk).onConflictDoNothing();
  }
}

export async function markAllRead(ctx: Ctx, u: AuthUser) {
  const all = await listNotifications(ctx, u, 500);
  await markRead(ctx, u, all.filter((n) => !n.read).map((n) => n.id));
}

/** Buat notifikasi untuk dokumen Active yang sudah/akan kedaluwarsa (<= 30 hari). Idempoten. */
export async function runExpiryScan({ db, t }: Ctx) {
  const today = ymd(0);
  const docs = await db
    .select()
    .from(t.documents)
    .where(and(eq(t.documents.status, 'Active'), lte(t.documents.expiryDate, ymd(30))));
  let created = 0;
  for (const d of docs) {
    const expired = d.expiryDate < today;
    const days = daysBetween(today, d.expiryDate);
    created += await notify({ db, t }, {
      type: expired ? 'expiry' : 'warning',
      title: `${expired ? 'Kedaluwarsa' : 'Akan Kedaluwarsa'}: ${d.number} (${d.version})`,
      description: expired
        ? `${d.title} telah melewati masa berlaku.`
        : `Masa berlaku ${d.title} tersisa ${days} hari lagi.`,
      dedupeKey: `expiry:${d.id}:${expired ? 'expired' : 'soon'}`,
    });
  }
  return { scanned: docs.length, created };
}
