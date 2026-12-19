export const uuid = () => crypto.randomUUID();
export const nowIso = () => new Date().toISOString();
export const ymd = (offsetDays = 0) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
};
export const daysBetween = (fromYmd: string, toYmd: string) =>
  Math.round((Date.parse(toYmd) - Date.parse(fromYmd)) / 86_400_000);
export const escapeLike = (s: string) => s.replace(/[\\%_]/g, '\\$&');
export const safeFileName = (n: string) => n.replace(/[^\w.\- ]+/g, '_').slice(0, 120);

/** "v1.9" -> "v1.10". Mengambil versi tertinggi dari daftar, lalu menaikkan minor. */
export function nextVersion(existing: string[]): string {
  let best: [number, number] = [1, -1];
  for (const v of existing) {
    const m = /^v(\d+)\.(\d+)$/.exec(v);
    if (!m) continue;
    const cur: [number, number] = [Number(m[1]), Number(m[2])];
    if (cur[0] > best[0] || (cur[0] === best[0] && cur[1] > best[1])) best = cur;
  }
  return `v${best[0]}.${best[1] + 1}`;
}
