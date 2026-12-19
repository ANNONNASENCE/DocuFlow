import { sign } from 'hono/jwt';
import type { Env } from '../env';

const ITER = 100_000; // batas PBKDF2 di Cloudflare Workers
const enc = new TextEncoder();
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function derive(password: string, salt: Uint8Array, iterations: number) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
  return new Uint8Array(bits);
}

export async function hashPassword(password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${ITER}$${b64(salt)}$${b64(await derive(password, salt, ITER))}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [, iter, salt, hash] = stored.split('$');
  const got = await derive(password, unb64(salt), Number(iter));
  const want = unb64(hash);
  let diff = got.length ^ want.length;
  for (let i = 0; i < got.length; i++) diff |= got[i] ^ (want[i] ?? 0);
  return diff === 0;
}

// Hash tiruan agar waktu respons login tidak membocorkan apakah email terdaftar.
export const DUMMY_HASH = `pbkdf2$${ITER}$${b64(new Uint8Array(16))}$${b64(new Uint8Array(32))}`;

export const signAccessToken = (env: Env, userId: string, role: string) =>
  sign({ sub: userId, role, typ: 'access', exp: Math.floor(Date.now() / 1000) + 12 * 3600 }, env.JWT_SECRET, 'HS256');

export const signDownloadToken = (env: Env, userId: string, docId: string) =>
  sign({ sub: userId, doc: docId, typ: 'download', exp: Math.floor(Date.now() / 1000) + 60 }, env.JWT_SECRET, 'HS256');
