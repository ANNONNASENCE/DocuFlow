import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import type { PickedFile } from './types';

export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8787').replace(/\/$/, '');
const TOKEN_KEY = 'docuflow.token';

let token: string | null = null;
let onUnauthorized: () => void = () => {};
export const setUnauthorizedHandler = (fn: () => void) => (onUnauthorized = fn);
export const loadToken = async () => (token = await AsyncStorage.getItem(TOKEN_KEY));
export const saveToken = async (t: string | null) => {
  token = t;
  if (t) await AsyncStorage.setItem(TOKEN_KEY, t);
  else await AsyncStorage.removeItem(TOKEN_KEY);
};

export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

export async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
  let payload: BodyInit | undefined;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }

  let res: Response;
  try { res = await fetch(`${API_URL}/api${path}`, { method, headers, body: payload }); }
  catch { throw new ApiError(`Tidak dapat terhubung ke server (${API_URL})`, 0); }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized();
    throw new ApiError(data?.error ?? `Permintaan gagal (${res.status})`, res.status);
  }
  return data as T;
}

/** Bentuk FormData untuk unggah dokumen (web: File asli; native: {uri,name,type}). */
export function toFormData(fields: Record<string, string | undefined>, file?: PickedFile) {
  const f = new FormData();
  Object.entries(fields).forEach(([k, v]) => v !== undefined && f.append(k, v));
  if (file) {
    if (Platform.OS === 'web' && file.file) f.append('file', file.file, file.name);
    else f.append('file', { uri: file.uri, name: file.name, type: file.mimeType ?? 'application/octet-stream' } as unknown as Blob);
  }
  return f;
}
