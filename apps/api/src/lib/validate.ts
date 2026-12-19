import { zValidator } from '@hono/zod-validator';
import type { ZodSchema } from 'zod';

type Target = 'json' | 'query' | 'form';
export const v = <T extends ZodSchema>(target: Target, schema: T) =>
  zValidator(target, schema, (res, c) => {
    if (!res.success) {
      const i = res.error.issues[0];
      const where = i?.path.length ? `${i.path.join('.')}: ` : '';
      return c.json({ error: `${where}${i?.message ?? 'Data tidak valid'}` }, 400);
    }
  });
