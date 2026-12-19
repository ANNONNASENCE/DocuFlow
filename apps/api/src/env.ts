import type { Ctx } from './db/client';
import type { Role } from './db/constants';

export type Env = {
  DB?: D1Database; // mode D1
  DATABASE_URL?: string; // mode Supabase / Postgres
  FILES?: R2Bucket; // penyimpanan file: R2 ...
  SUPABASE_URL?: string; // ... atau Supabase Storage
  SUPABASE_SERVICE_KEY?: string;
  SUPABASE_BUCKET?: string;
  JWT_SECRET: string;
  CORS_ORIGIN?: string; // daftar origin dipisah koma, default '*'
  ALLOW_REGISTRATION?: string; // 'false' untuk menutup pendaftaran publik
};

export type AuthUser = { id: string; name: string; email: string; role: Role; dept: string };
export type AppEnv = { Bindings: Env; Variables: { ctx: Ctx; user: AuthUser } };
