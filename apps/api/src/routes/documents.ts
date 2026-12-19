import { Hono, type Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { and, desc, eq, ne, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { AppEnv } from '../env';
import { CATEGORIES, STATUSES } from '../db/constants';
import type { Schema } from '../db/client';
import { authenticate, requireRole } from '../middleware/auth';
import { signDownloadToken } from '../lib/crypto';
import { putFile } from '../lib/storage';
import { escapeLike, nextVersion, nowIso, safeFileName, uuid } from '../lib/util';
import { v } from '../lib/validate';
import { audit, notify } from '../services/events';

type DocRow = Schema['documents']['$inferSelect'];

export const toDoc = (d: DocRow) => ({
  id: d.id, number: d.number, title: d.title, category: d.category, dept: d.dept, version: d.version,
  status: d.status, expiryDate: d.expiryDate, fileName: d.fileName, hasFile: Boolean(d.fileKey), note: d.note,
  submittedByName: d.submittedByName, reviewedByName: d.reviewedByName, reviewedAt: d.reviewedAt,
  reviewReason: d.reviewReason, createdAt: d.createdAt,
});

const MAX_FILE = 10 * 1024 * 1024;
const EXT = /\.(pdf|docx?|xlsx?)$/i;

const fields = z.object({
  number: z.string().trim().min(3, 'Nomor dokumen minimal 3 karakter').max(40).transform((s) => s.toUpperCase()),
  title: z.string().trim().min(3, 'Judul minimal 3 karakter').max(200),
  category: z.enum(CATEGORIES),
  dept: z.string().trim().min(1, 'Departemen wajib diisi').max(80),
  expiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD').refine((s) => !Number.isNaN(Date.parse(s)), 'Tanggal tidak valid'),
  note: z.string().trim().min(1, 'Catatan wajib diisi').max(1000),
  file: z.instanceof(File).optional(),
});

async function submit(c: Context<AppEnv>, input: z.infer<typeof fields>, prev?: DocRow) {
  const { db, t } = c.var.ctx;
  const user = c.var.user;
  const number = prev ? prev.number : input.number;

  const existing = await db
    .select({ version: t.documents.version, status: t.documents.status })
    .from(t.documents)
    .where(eq(t.documents.number, number));
  if (!prev && existing.length) throw new HTTPException(409, { message: `Nomor ${number} sudah ada. Gunakan "Ajukan Revisi".` });
  if (existing.some((e) => e.status === 'Pending')) {
    throw new HTTPException(409, { message: `${number} masih punya versi yang menunggu approval` });
  }

  const id = uuid();
  const { file } = input;
  if (file) {
    if (!EXT.test(file.name)) throw new HTTPException(400, { message: 'Format file harus PDF, DOC(X), atau XLS(X)' });
    if (file.size > MAX_FILE) throw new HTTPException(400, { message: 'Ukuran file maksimal 10 MB' });
  }
  const fileKey = file ? await putFile(c.env, `documents/${id}/${safeFileName(file.name)}`, file) : null;

  const version = prev ? nextVersion(existing.map((e) => e.version)) : 'v1.0';
  const [doc] = await db
    .insert(t.documents)
    .values({
      id, number, version, status: 'Pending', title: input.title, category: input.category, dept: input.dept,
      expiryDate: input.expiryDate, note: input.note, fileName: file?.name ?? null, fileKey,
      submittedBy: user.id, submittedByName: user.name, createdAt: nowIso(),
    })
    .returning();

  await audit(c.var.ctx, user, prev ? 'Upload Revisi' : 'Upload Baru', `${number} (${version}) diajukan untuk persetujuan`);
  await notify(c.var.ctx, { type: 'approval', audience: 'reviewers', title: `Menunggu Approval: ${number} (${version})`, description: input.note });
  return doc;
}

async function findDoc(c: Context<AppEnv>, id: string) {
  const { db, t } = c.var.ctx;
  const [d] = await db.select().from(t.documents).where(eq(t.documents.id, id)).limit(1);
  if (!d) throw new HTTPException(404, { message: 'Dokumen tidak ditemukan' });
  return d;
}

const docs = new Hono<AppEnv>();
docs.use('*', authenticate);

docs.get(
  '/',
  v('query', z.object({
    q: z.string().optional(),
    category: z.enum(CATEGORIES).optional(),
    status: z.enum(STATUSES).optional(),
    dept: z.string().optional(),
  })),
  async (c) => {
    const f = c.req.valid('query');
    const { db, t } = c.var.ctx;
    const q = f.q?.trim().toLowerCase();
    const like = q ? `%${escapeLike(q)}%` : null;
    const rows = await db
      .select()
      .from(t.documents)
      .where(and(
        f.category ? eq(t.documents.category, f.category) : undefined,
        f.status ? eq(t.documents.status, f.status) : undefined,
        f.dept ? eq(t.documents.dept, f.dept) : undefined,
        like
          ? or(...[t.documents.number, t.documents.title, t.documents.note, t.documents.dept].map(
              (col) => sql`lower(${col}) like ${like} escape '\\'`,
            ))
          : undefined,
      ))
      .orderBy(desc(t.documents.createdAt))
      .limit(500);
    return c.json(rows.map(toDoc));
  },
);

docs.get('/:id', async (c) => c.json(toDoc(await findDoc(c, c.req.param('id')))));

docs.post('/', requireRole('Admin', 'Editor'), v('form', fields), async (c) =>
  c.json(toDoc(await submit(c, c.req.valid('form'))), 201),
);

docs.post('/:id/revisions', requireRole('Admin', 'Editor'), v('form', fields.omit({ number: true }).extend({ number: z.string().optional() })), async (c) => {
  const prev = await findDoc(c, c.req.param('id'));
  if (prev.status !== 'Active' && prev.status !== 'Rejected') {
    throw new HTTPException(409, { message: 'Revisi hanya bisa diajukan dari versi Active atau Rejected' });
  }
  return c.json(toDoc(await submit(c, { ...c.req.valid('form'), number: prev.number }, prev)), 201);
});

async function review(c: Context<AppEnv>, decision: 'approve' | 'reject', reason?: string) {
  const { db, t } = c.var.ctx;
  const user = c.var.user;
  const doc = await findDoc(c, c.req.param('id') as string);
  if (doc.status !== 'Pending') throw new HTTPException(409, { message: 'Dokumen ini tidak sedang menunggu approval' });
  if (doc.submittedBy === user.id && user.role !== 'Admin') {
    throw new HTTPException(403, { message: 'Anda tidak dapat menyetujui/menolak dokumen yang Anda ajukan sendiri' });
  }
  const approve = decision === 'approve';
  const [upd] = await db
    .update(t.documents)
    .set({ status: approve ? 'Active' : 'Rejected', reviewedByName: user.name, reviewedAt: nowIso(), reviewReason: reason ?? null })
    .where(and(eq(t.documents.id, doc.id), eq(t.documents.status, 'Pending'))) // cegah double-approve
    .returning();
  if (!upd) throw new HTTPException(409, { message: 'Dokumen sudah diproses pengguna lain' });

  if (approve) {
    // Promosi dulu, baru arsipkan versi lama: bila langkah ke-2 gagal, dokumen lama tetap berlaku (bukan kosong).
    await db.update(t.documents).set({ status: 'Obsolete' })
      .where(and(eq(t.documents.number, doc.number), eq(t.documents.status, 'Active'), ne(t.documents.id, doc.id)));
    await audit(c.var.ctx, user, 'Disetujui', `${doc.number} (${doc.version}) disetujui & berstatus Active`);
    await notify(c.var.ctx, { type: 'info', title: `Dokumen Dirilis: ${doc.number} (${doc.version})`, description: `Disetujui oleh ${user.name}; versi sebelumnya diarsipkan.` });
  } else {
    await audit(c.var.ctx, user, 'Ditolak', `${doc.number} (${doc.version}) dikembalikan untuk revisi`);
    if (doc.submittedBy) {
      await notify(c.var.ctx, {
        type: 'warning', audience: `user:${doc.submittedBy}`, title: `Perlu Revisi: ${doc.number} (${doc.version})`,
        description: reason ? `Ditolak oleh ${user.name}: ${reason}` : `Ditolak oleh ${user.name} dan perlu perbaikan.`,
      });
    }
  }
  return c.json(toDoc(upd));
}

docs.post('/:id/approve', requireRole('Admin', 'Approver'), (c) => review(c, 'approve'));
docs.post('/:id/reject', requireRole('Admin', 'Approver'), v('json', z.object({ reason: z.string().trim().max(500).optional() })), (c) =>
  review(c, 'reject', c.req.valid('json').reason || undefined),
);

// Tautan unduhan berumur 60 detik, agar bisa dibuka lewat Linking/<a> tanpa header Authorization.
docs.post('/:id/download-link', async (c) => {
  const d = await findDoc(c, c.req.param('id'));
  if (!d.fileKey) throw new HTTPException(404, { message: 'Dokumen ini belum memiliki file tersimpan' });
  const token = await signDownloadToken(c.env, c.var.user.id, d.id);
  return c.json({ url: `${new URL(c.req.url).origin}/api/files/${d.id}?token=${token}` });
});

export default docs;
