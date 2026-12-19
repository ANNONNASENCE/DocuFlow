import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';
import { drizzle as drizzleD1 } from 'drizzle-orm/d1';
import * as sqliteSchema from './schema.sqlite';
import * as pgSchema from './schema.pg';
import type { Env } from '../env';

export type Schema = typeof sqliteSchema;
export type Db = BaseSQLiteDatabase<'async', unknown, Schema>;
/** `t` = tabel milik dialek aktif, `db` = instance Drizzle-nya. */
export type Ctx = { db: Db; t: Schema };

/*
 * Seluruh query aplikasi memakai subset API Drizzle yang identik di SQLite & Postgres
 * (select/insert/update/delete/returning/onConflictDoNothing, tanpa fungsi spesifik dialek).
 * Karena itu pg di-cast ke tipe sqlite: satu basis kode, dua database.
 */
const isWorkers = typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers';
let pgCtx: Ctx | undefined;

export async function getCtx(env: Env): Promise<Ctx> {
  if (env.DB) return { db: drizzleD1(env.DB, { schema: sqliteSchema }) as unknown as Db, t: sqliteSchema };
  if (!env.DATABASE_URL) throw new Error('Set binding D1 "DB" atau secret DATABASE_URL (Supabase).');
  if (pgCtx) return pgCtx;

  const [{ drizzle }, { default: postgres }] = await Promise.all([import('drizzle-orm/postgres-js'), import('postgres')]);
  // prepare:false wajib untuk pooler mode transaksi Supabase (port 6543).
  const sql = postgres(env.DATABASE_URL, { prepare: false, max: isWorkers ? 1 : 5 });
  const ctx: Ctx = { db: drizzle(sql, { schema: pgSchema }) as unknown as Db, t: pgSchema as unknown as Schema };
  // Di Workers koneksi tidak boleh dipakai lintas request; di Node boleh di-cache.
  if (!isWorkers) pgCtx = ctx;
  return ctx;
}
