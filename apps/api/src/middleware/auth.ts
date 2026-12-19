import { createMiddleware } from 'hono/factory';
import { HTTPException } from 'hono/http-exception';
import { verify } from 'hono/jwt';
import { eq } from 'drizzle-orm';
import type { AppEnv } from '../env';
import type { Role } from '../db/constants';

/** Memuat koneksi DB ke context. `resolve` disuntik agar mudah diuji. */
export const withDb = (resolve: (env: AppEnv['Bindings']) => Promise<AppEnv['Variables']['ctx']>) =>
  createMiddleware<AppEnv>(async (c, next) => {
    c.set('ctx', await resolve(c.env));
    await next();
  });

export const authenticate = createMiddleware<AppEnv>(async (c, next) => {
  const h = c.req.header('Authorization');
  const token = h?.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) throw new HTTPException(401, { message: 'Silakan login terlebih dahulu' });

  let sub: string;
  try {
    const p = await verify(token, c.env.JWT_SECRET, 'HS256');
    if (p.typ !== 'access') throw new Error('typ');
    sub = String(p.sub);
  } catch {
    throw new HTTPException(401, { message: 'Sesi tidak valid atau sudah berakhir' });
  }

  const { db, t } = c.var.ctx;
  const [u] = await db.select().from(t.users).where(eq(t.users.id, sub)).limit(1);
  if (!u || !u.active) throw new HTTPException(401, { message: 'Akun tidak aktif' });
  c.set('user', { id: u.id, name: u.name, email: u.email, role: u.role, dept: u.dept });
  await next();
});

export const requireRole = (...roles: Role[]) =>
  createMiddleware<AppEnv>(async (c, next) => {
    if (!roles.includes(c.var.user.role)) {
      throw new HTTPException(403, { message: `Aksi ini hanya untuk peran: ${roles.join(', ')}` });
    }
    await next();
  });
