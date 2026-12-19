export type Role = 'Admin' | 'Editor' | 'Approver' | 'Viewer';
export type Category = 'SOP' | 'WI' | 'Kontrak' | 'Form' | 'Sertifikat';
export type Status = 'Active' | 'Pending' | 'Rejected' | 'Obsolete';
export const ROLES: Role[] = ['Admin', 'Editor', 'Approver', 'Viewer'];
export const CATEGORIES: Category[] = ['SOP', 'WI', 'Kontrak', 'Form', 'Sertifikat'];
export const STATUSES: Status[] = ['Active', 'Pending', 'Rejected', 'Obsolete'];

export type User = { id: string; name: string; email: string; role: Role; dept: string; active: boolean };
export type Doc = {
  id: string; number: string; title: string; category: Category; dept: string; version: string; status: Status;
  expiryDate: string; fileName: string | null; hasFile: boolean; note: string;
  submittedByName: string | null; reviewedByName: string | null; reviewedAt: string | null; reviewReason: string | null; createdAt: string;
};
export type Log = { id: string; action: string; detail: string; userName: string; createdAt: string };
export type Notif = { id: string; type: 'approval' | 'expiry' | 'warning' | 'info'; title: string; description: string; createdAt: string; read: boolean };
export type Dashboard = {
  stats: { active: number; pending: number; users: number; alerts: number };
  categories: { category: Category; count: number }[];
  recentLogs: Log[];
  expiring: { id: string; number: string; title: string; version: string; expiryDate: string }[];
};
export type DocInput = { number?: string; title: string; category: Category; dept: string; expiryDate: string; note: string; file?: PickedFile };
export type PickedFile = { name: string; uri: string; mimeType?: string; file?: File };
