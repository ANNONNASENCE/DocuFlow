import type { Env } from '../env';

const supa = (env: Env) =>
  env.SUPABASE_URL && env.SUPABASE_SERVICE_KEY
    ? { base: `${env.SUPABASE_URL}/storage/v1/object`, key: env.SUPABASE_SERVICE_KEY, bucket: env.SUPABASE_BUCKET ?? 'docuflow_files' }
    : null;
const encKey = (k: string) => k.split('/').map(encodeURIComponent).join('/');

export const storageConfigured = (env: Env) => Boolean(env.FILES || supa(env));

/** Simpan file; mengembalikan key, atau null bila storage belum dikonfigurasi. */
export async function putFile(env: Env, key: string, file: File): Promise<string | null> {
  if (env.FILES) {
    await env.FILES.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: file.type || undefined } });
    return key;
  }
  const s = supa(env);
  if (s) {
    const r = await fetch(`${s.base}/${s.bucket}/${encKey(key)}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${s.key}`, 'Content-Type': file.type || 'application/octet-stream', 'x-upsert': 'true' },
      body: await file.arrayBuffer(),
    });
    if (!r.ok) throw new Error(`Supabase Storage gagal (${r.status})`);
    return key;
  }
  return null;
}

export async function getFile(env: Env, key: string): Promise<{ body: ReadableStream; type: string } | null> {
  if (env.FILES) {
    const o = await env.FILES.get(key);
    return o ? { body: o.body, type: o.httpMetadata?.contentType ?? 'application/octet-stream' } : null;
  }
  const s = supa(env);
  if (s) {
    const r = await fetch(`${s.base}/authenticated/${s.bucket}/${encKey(key)}`, { headers: { Authorization: `Bearer ${s.key}` } });
    return r.ok && r.body ? { body: r.body, type: r.headers.get('content-type') ?? 'application/octet-stream' } : null;
  }
  return null;
}
