import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import type { AppEnv } from '../env';
import { ROLES } from '../db/constants';
import { authenticate, requireRole } from '../middleware/auth';
import { hashPassword } from '../lib/crypto';
import { nowIso, uuid } from '../lib/util';
import { v } from '../lib/validate';
import { audit } from '../services/events';
import { publicUser } from './auth';

const users = new Hono<AppEnv>();
users.use('*', authenticate, requireRole('Admin'));

users.get('/', async (c) => {
  const { db, t } = c.var.ctx;
  return c.json((await db.select().from(t.users).orderBy(asc(t.users.name))).map(publicUser));
});

users.post(
  '/',
  v('json', z.object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().toLowerCase().email('Email tidak valid'),
    password: z.string().min(8, 'Password minimal 8 karakter').max(128),
    role: z.enum(ROLES),
    dept: z.string().trim().min(1).max(80),
  })),
  async (c) => {
    const b = c.req.valid('json');
    const { db, t } = c.var.ctx;
    const [dup] = await db.select({ id: t.users.id }).from(t.users).where(eq(t.users.email, b.email)).limit(1);
    if (dup) throw new HTTPException(409, { message: 'Email sudah terdaftar' });
    const { password, ...rest } = b;
    const [u] = await db
      .insert(t.users)
      .values({ id: uuid(), ...rest, passwordHash: await hashPassword(password), active: true, createdAt: nowIso() })
      .returning();
    await audit(c.var.ctx, c.var.user, 'Tambah Pengguna', `${u.name} ditambahkan sebagai ${u.role}`);
    return c.json(publicUser(u), 201);
  },
);

users.patch(
  '/:id',
  v('json', z.object({
    role: z.enum(ROLES).optional(),
    dept: z.string().trim().min(1).max(80).optional(),
    active: z.boolean().optional(),
  })),
  async (c) => {
    const id = c.req.param('id');
    const b = c.req.valid('json');
    const { db, t } = c.var.ctx;
    if (id === c.var.user.id && (b.active === false || (b.role && b.role !== c.var.user.role))) {
      throw new HTTPException(400, { message: 'Anda tidak dapat menonaktifkan akun atau mengubah peran Anda sendiri' });
    }
    if (!Object.keys(b).length) throw new HTTPException(400, { message: 'Tidak ada perubahan' });
    const [u] = await db.update(t.users).set(b).where(eq(t.users.id, id)).returning();
    if (!u) throw new HTTPException(404, { message: 'Pengguna tidak ditemukan' });
    const what = [b.active !== undefined && `status ${b.active ? 'Aktif' : 'Nonaktif'}`, b.role && `peran ${b.role}`, b.dept && `dept ${b.dept}`]
      .filter(Boolean).join(', ');
    await audit(c.var.ctx, c.var.user, 'Update Pengguna', `${u.name}: ${what}`);
    return c.json(publicUser(u));
  },
);

export default users;
