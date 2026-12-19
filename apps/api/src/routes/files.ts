import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { verify } from 'hono/jwt';
import { eq } from 'drizzle-orm';
import type { AppEnv } from '../env';
import { getFile } from '../lib/storage';

// Publik, tetapi hanya dengan token unduhan berumur pendek dari POST /documents/:id/download-link.
const files = new Hono<AppEnv>();

files.get('/:id', async (c) => {
  const id = c.req.param('id');
  try {
    const p = await verify(c.req.query('token') ?? '', c.env.JWT_SECRET, 'HS256');
    if (p.typ !== 'download' || p.doc !== id) throw new Error();
  } catch {
    throw new HTTPException(401, { message: 'Tautan unduhan tidak valid atau kedaluwarsa' });
  }
  const { db, t } = c.var.ctx;
  const [d] = await db.select().from(t.documents).where(eq(t.documents.id, id)).limit(1);
  const f = d?.fileKey ? await getFile(c.env, d.fileKey) : null;
  if (!d || !f) throw new HTTPException(404, { message: 'File tidak ditemukan' });
  return new Response(f.body, {
    headers: {
      'Content-Type': f.type,
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(d.fileName ?? 'dokumen')}`,
      'Cache-Control': 'private, no-store',
    },
  });
});

export default files;
