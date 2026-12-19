// Skema untuk Cloudflare D1 (SQLite). Cerminannya untuk Supabase ada di schema.pg.ts —
// nama tabel/kolom HARUS tetap identik. Timestamp & tanggal disimpan sebagai teks ISO-8601
// agar urutan, seed SQL, dan format API sama di kedua database.
import { sqliteTable, text, integer, index, uniqueIndex, primaryKey } from 'drizzle-orm/sqlite-core';
import { ROLES, CATEGORIES, STATUSES, NOTIF_TYPES } from './constants';

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: text('role', { enum: ROLES }).notNull().default('Viewer'),
  dept: text('dept').notNull(),
  active: integer('active', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull(),
});

export const documents = sqliteTable(
  'documents',
  {
    id: text('id').primaryKey(),
    number: text('number').notNull(),
    title: text('title').notNull(),
    category: text('category', { enum: CATEGORIES }).notNull(),
    dept: text('dept').notNull(),
    version: text('version').notNull(),
    status: text('status', { enum: STATUSES }).notNull().default('Pending'),
    expiryDate: text('expiry_date').notNull(),
    fileName: text('file_name'),
    fileKey: text('file_key'),
    note: text('note').notNull(),
    submittedBy: text('submitted_by').references(() => users.id),
    submittedByName: text('submitted_by_name'),
    reviewedByName: text('reviewed_by_name'),
    reviewedAt: text('reviewed_at'),
    reviewReason: text('review_reason'),
    createdAt: text('created_at').notNull(),
  },
  (t) => [
    uniqueIndex('documents_number_version_uq').on(t.number, t.version),
    index('documents_status_idx').on(t.status),
    index('documents_expiry_idx').on(t.expiryDate),
  ],
);

export const auditLogs = sqliteTable('audit_logs', {
  id: text('id').primaryKey(),
  action: text('action').notNull(),
  detail: text('detail').notNull(),
  userId: text('user_id'),
  userName: text('user_name').notNull(),
  createdAt: text('created_at').notNull(),
});

// audience: 'all' | 'reviewers' (Admin + Approver) | 'user:<id>'
export const notifications = sqliteTable('notifications', {
  id: text('id').primaryKey(),
  type: text('type', { enum: NOTIF_TYPES }).notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  audience: text('audience').notNull().default('all'),
  dedupeKey: text('dedupe_key').unique(),
  createdAt: text('created_at').notNull(),
});

export const notificationReads = sqliteTable(
  'notification_reads',
  {
    notificationId: text('notification_id').notNull().references(() => notifications.id, { onDelete: 'cascade' }),
    userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    readAt: text('read_at').notNull(),
  },
  (t) => [primaryKey({ columns: [t.notificationId, t.userId] })],
);
