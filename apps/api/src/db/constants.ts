export const ROLES = ['Admin', 'Editor', 'Approver', 'Viewer'] as const;
export const CATEGORIES = ['SOP', 'WI', 'Kontrak', 'Form', 'Sertifikat'] as const;
export const STATUSES = ['Active', 'Pending', 'Rejected', 'Obsolete'] as const;
export const NOTIF_TYPES = ['approval', 'expiry', 'warning', 'info'] as const;
export type Role = (typeof ROLES)[number];
export type Category = (typeof CATEGORIES)[number];
export type Status = (typeof STATUSES)[number];
export type NotifType = (typeof NOTIF_TYPES)[number];
