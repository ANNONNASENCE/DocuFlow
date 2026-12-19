// Tes asap end-to-end: Hono app + Drizzle (libsql in-memory, skema SQLite yang sama dengan D1).
import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createApp } from '../src/app';
import * as t from '../src/db/schema.sqlite';
import type { Ctx } from '../src/db/client';

const client = createClient({ url: ':memory:' });
const dir = new URL('../drizzle/sqlite/', import.meta.url);
for (const f of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort())
  for (const stmt of readFileSync(new URL(f, dir), 'utf8').split('--> statement-breakpoint')) if (stmt.trim()) await client.execute(stmt);

const ctx = { db: drizzle(client, { schema: t }), t } as unknown as Ctx;
const app = createApp(async () => ctx);
const env = { JWT_SECRET: 'test-secret-test-secret-test-secret' };

let token = '';
async function call(method: string, path: string, body?: unknown, tok = token) {
  const headers: Record<string, string> = tok ? { Authorization: `Bearer ${tok}` } : {};
  let init: RequestInit = { method, headers };
  if (body instanceof FormData) init.body = body;
  else if (body) { headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(body); }
  const res = await app.request(path, init, env);
  return { status: res.status, json: (await res.json().catch(() => null)) as any };
}
const form = (o: Record<string, string>, file?: File) => {
  const f = new FormData();
  Object.entries(o).forEach(([k, v]) => f.append(k, v));
  if (file) f.append('file', file);
  return f;
};

// auth: user pertama = Admin, berikutnya Viewer
let r = await call('POST', '/api/auth/register', { name: 'Admin Satu', email: 'a@x.co', password: 'password123', dept: 'IT' }, '');
assert.equal(r.status, 201); assert.equal(r.json.user.role, 'Admin'); const adminTok = r.json.token; token = adminTok;
r = await call('POST', '/api/auth/register', { name: 'Budi', email: 'b@x.co', password: 'password123', dept: 'QA' }, '');
assert.equal(r.json.user.role, 'Viewer'); const viewerTok = r.json.token; const viewerId = r.json.user.id;
assert.equal((await call('POST', '/api/auth/login', { email: 'a@x.co', password: 'salah-salah' }, '')).status, 401);
assert.equal((await call('GET', '/api/documents', undefined, '')).status, 401);

// Admin membuat Editor & Approver
const mk = async (name: string, email: string, role: string) => {
  const u = await call('POST', '/api/users', { name, email, password: 'password123', role, dept: 'QA' });
  assert.equal(u.status, 201);
  return (await call('POST', '/api/auth/login', { email, password: 'password123' }, '')).json.token as string;
};
const editorTok = await mk('Edi', 'e@x.co', 'Editor');
const apprTok = await mk('Appi', 'p@x.co', 'Approver');
assert.equal((await call('GET', '/api/users', undefined, viewerTok)).status, 403);

// RBAC unggah
const base = { number: 'sop-qa-100', title: 'Prosedur Uji', category: 'SOP', dept: 'QA', expiryDate: '2030-01-01', note: 'Rilis awal' };
assert.equal((await call('POST', '/api/documents', form(base), viewerTok)).status, 403);
r = await call('POST', '/api/documents', form(base, new File(['halo'], 'a.pdf', { type: 'application/pdf' })), editorTok);
assert.equal(r.status, 201); assert.equal(r.json.number, 'SOP-QA-100'); assert.equal(r.json.version, 'v1.0'); assert.equal(r.json.status, 'Pending');
const d1 = r.json.id;
assert.equal((await call('POST', '/api/documents', form(base), editorTok)).status, 409); // nomor ganda
assert.equal((await call('POST', '/api/documents', form({ ...base, expiryDate: 'besok' }), editorTok)).status, 400);

// approval
assert.equal((await call('POST', `/api/documents/${d1}/approve`, undefined, editorTok)).status, 403);
r = await call('POST', `/api/documents/${d1}/approve`, undefined, apprTok);
assert.equal(r.status, 200); assert.equal(r.json.status, 'Active');
assert.equal((await call('POST', `/api/documents/${d1}/approve`, undefined, apprTok)).status, 409);

// revisi -> v1.1 -> approve -> v1.0 Obsolete
r = await call('POST', `/api/documents/${d1}/revisions`, form({ ...base, note: 'Revisi 1' }), editorTok);
assert.equal(r.status, 201); assert.equal(r.json.version, 'v1.1'); const d2 = r.json.id;
assert.equal((await call('POST', `/api/documents/${d1}/revisions`, form(base), editorTok)).status, 409); // masih pending
await call('POST', `/api/documents/${d2}/approve`, undefined, apprTok);
r = await call('GET', '/api/documents?q=SOP-QA_100%25');  // karakter LIKE di-escape -> tidak ada hasil
assert.equal(r.json.length, 0);
r = await call('GET', '/api/documents?q=prosedur&status=Obsolete');
assert.deepEqual(r.json.map((d: any) => d.version), ['v1.0']);

// tolak -> notifikasi ke pengaju
r = await call('POST', '/api/documents', form({ ...base, number: 'WI-1', note: 'x' }), editorTok); const d3 = r.json.id;
assert.equal((await call('POST', `/api/documents/${d3}/reject`, { reason: 'Kurang lengkap' }, apprTok)).json.status, 'Rejected');
r = await call('GET', '/api/notifications', undefined, editorTok);
assert.ok(r.json.some((n: any) => n.title.startsWith('Perlu Revisi') && !n.read));
assert.ok(!(await call('GET', '/api/notifications', undefined, viewerTok)).json.some((n: any) => n.title.startsWith('Perlu Revisi')));
await call('POST', '/api/notifications/read-all', undefined, editorTok);
assert.equal((await call('GET', '/api/dashboard', undefined, editorTok)).json.stats.alerts, 0);

// unduhan: storage belum dikonfigurasi -> file tidak tersimpan
assert.equal((await call('POST', `/api/documents/${d1}/download-link`)).status, 404);

// pemindai kedaluwarsa bersifat idempoten
await ctx.db.update(t.documents).set({ expiryDate: '2020-01-01' }).where((await import('drizzle-orm')).eq(t.documents.id, d2));
assert.equal((await call('POST', '/api/jobs/expiry-scan')).json.created, 1);
assert.equal((await call('POST', '/api/jobs/expiry-scan')).json.created, 0);

// pengguna: tak bisa menonaktifkan diri sendiri; nonaktif = token langsung ditolak
const me = (await call('GET', '/api/auth/me')).json.user.id;
assert.equal((await call('PATCH', `/api/users/${me}`, { active: false })).status, 400);
await call('PATCH', `/api/users/${viewerId}`, { active: false });
assert.equal((await call('GET', '/api/documents', undefined, viewerTok)).status, 401);

r = await call('GET', '/api/dashboard');
console.log('dashboard:', JSON.stringify(r.json.stats), r.json.categories);
console.log('OK — semua pemeriksaan lulus');
