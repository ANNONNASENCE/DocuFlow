import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, toFormData } from './client';
import type { Dashboard, Doc, DocInput, Log, Notif, Role, Status, Category, User } from './types';

export type DocFilter = { q?: string; category?: Category | 'ALL'; status?: Status | 'ALL'; dept?: string };

export const useDashboard = () => useQuery({ queryKey: ['dashboard'], queryFn: () => api<Dashboard>('GET', '/dashboard') });
export const useLogs = () => useQuery({ queryKey: ['logs'], queryFn: () => api<Log[]>('GET', '/logs?limit=200') });
export const useNotifications = () => useQuery({ queryKey: ['notifications'], queryFn: () => api<Notif[]>('GET', '/notifications') });
export const useUsers = (enabled: boolean) => useQuery({ queryKey: ['users'], queryFn: () => api<User[]>('GET', '/users'), enabled });
export const useDocument = (id: string | null) =>
  useQuery({ queryKey: ['doc', id], queryFn: () => api<Doc>('GET', `/documents/${id}`), enabled: !!id });

export function useDocuments(f: DocFilter = {}) {
  const p = new URLSearchParams();
  if (f.q?.trim()) p.set('q', f.q.trim());
  if (f.category && f.category !== 'ALL') p.set('category', f.category);
  if (f.status && f.status !== 'ALL') p.set('status', f.status);
  if (f.dept && f.dept !== 'ALL') p.set('dept', f.dept);
  const qs = p.toString();
  return useQuery({ queryKey: ['documents', qs], queryFn: () => api<Doc[]>('GET', `/documents${qs ? `?${qs}` : ''}`), placeholderData: (prev) => prev });
}

/** Semua mutasi memengaruhi dokumen, dashboard, log, dan notifikasi sekaligus. */
function useAction<A, R>(fn: (a: A) => Promise<R>, extra: string[] = []) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      for (const k of ['documents', 'doc', 'dashboard', 'logs', 'notifications', ...extra]) qc.invalidateQueries({ queryKey: [k] });
    },
  });
}

const docFields = (i: DocInput) => ({ number: i.number, title: i.title, category: i.category, dept: i.dept, expiryDate: i.expiryDate, note: i.note });

export const useSubmitDoc = () => useAction((i: DocInput) => api<Doc>('POST', '/documents', toFormData(docFields(i), i.file)));
export const useSubmitRevision = () =>
  useAction((a: { id: string; input: DocInput }) => api<Doc>('POST', `/documents/${a.id}/revisions`, toFormData({ ...docFields(a.input), number: undefined }, a.input.file)));
export const useApprove = () => useAction((id: string) => api<Doc>('POST', `/documents/${id}/approve`));
export const useReject = () => useAction((a: { id: string; reason?: string }) => api<Doc>('POST', `/documents/${a.id}/reject`, { reason: a.reason }));
export const useReadNotif = () => useAction((id: string) => api('POST', `/notifications/${id}/read`));
export const useReadAll = () => useAction(() => api('POST', '/notifications/read-all'));
export const useCreateUser = () =>
  useAction((u: { name: string; email: string; password: string; role: Role; dept: string }) => api<User>('POST', '/users', u), ['users']);
export const usePatchUser = () =>
  useAction((a: { id: string; patch: Partial<Pick<User, 'role' | 'dept' | 'active'>> }) => api<User>('PATCH', `/users/${a.id}`, a.patch), ['users']);
export const downloadLink = (id: string) => api<{ url: string }>('POST', `/documents/${id}/download-link`);
