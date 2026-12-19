import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { count, eq } from 'drizzle-orm';
import { z } from 'zod';
import type { AppEnv } from '../env';
import { authenticate } from '../middleware/auth';
import { DUMMY_HASH, hashPassword, signAccessToken, verifyPassword } from '../lib/crypto';
import { nowIso, uuid } from '../lib/util';
import { v } from '../lib/validate';
import { audit } from '../services/events';

export const publicUser = (u: { id: string; name: string; email: string; role: string; dept: string; active: boolean }) => ({
  id: u.id, name: u.name, email: u.email, role: u.role, dept: u.dept, active: u.active,
});

const email = z.string().trim().toLowerCase().email('Email tidak valid');
const password = z.string().min(8, 'Password minimal 8 karakter').max(128);

const auth = new Hono<AppEnv>();

auth.post(
  '/register',
  v('json', z.object({ name: z.string().trim().min(2).max(80), email, password, dept: z.string().trim().min(1).max(80) })),
  async (c) => {
    if (c.env.ALLOW_REGISTRATION === 'false') throw new HTTPException(403, { message: 'Pendaftaran mandiri ditutup' });
    const b = c.req.valid('json');
    const { db, t } = c.var.ctx;

    const [dup] = await db.select({ id: t.users.id }).from(t.users).where(eq(t.users.email, b.email)).limit(1);
    if (dup) throw new HTTPException(409, { message: 'Email sudah terdaftar' });

    // Pengguna pertama menjadi Admin (bootstrap); selanjutnya Viewer — Admin yang menaikkan peran.
    const [{ n }] = await db.select({ n: count() }).from(t.users);
    const [u] = await db
      .insert(t.users)
      .values({
        id: uuid(), name: b.name, email: b.email, dept: b.dept, role: Number(n) === 0 ? 'Admin' : 'Viewer',
        passwordHash: await hashPassword(b.password), active: true, createdAt: nowIso(),
      })
      .returning();
    await audit(c.var.ctx, u, 'Registrasi Akun', `${u.name} mendaftar sebagai ${u.role}`);
    return c.json({ token: await signAccessToken(c.env, u.id, u.role), user: publicUser(u) }, 201);
  },
);

auth.post('/login', v('json', z.object({ email, password: z.string().min(1) })), async (c) => {
  const b = c.req.valid('json');
  const { db, t } = c.var.ctx;
  const [u] = await db.select().from(t.users).where(eq(t.users.email, b.email)).limit(1);
  const ok = await verifyPassword(b.password, u?.passwordHash ?? DUMMY_HASH);
  if (!u || !ok) throw new HTTPException(401, { message: 'Email atau password salah' });
  if (!u.active) throw new HTTPException(403, { message: 'Akun dinonaktifkan. Hubungi administrator.' });
  return c.json({ token: await signAccessToken(c.env, u.id, u.role), user: publicUser(u) });
});

auth.get('/me', authenticate, (c) => c.json({ user: c.var.user }));

export default auth;
