// Skema untuk Supabase (PostgreSQL). Cermin dari schema.sqlite.ts — nama tabel/kolom
// HARUS tetap identik. Timestamp & tanggal sengaja teks ISO-8601 (sama seperti di D1).
import { pgTable, text, boolean, index, uniqueIndex, primaryKey } from 'drizzle-orm/pg-core';
import { ROLES, CATEGORIES, STATUSES, NOTIF_TYPES } from './constants';

export const users = pgTable('users', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: text('role', { enum: ROLES }).notNull().default('Viewer'),
  dept: text('dept').notNull(),
  active: boolean('active').notNull().default(true),
  createdAt: text('created_at').notNull(),
});

export const documents = pgTable(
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

export const auditLogs = pgTable('audit_logs', {
  id: text('id').primaryKey(),
  action: text('action').notNull(),
  detail: text('detail').notNull(),
  userId: text('user_id'),
  userName: text('user_name').notNull(),
  createdAt: text('created_at').notNull(),
});

// audience: 'all' | 'reviewers' (Admin + Approver) | 'user:<id>'
export const notifications = pgTable('notifications', {
  id: text('id').primaryKey(),
  type: text('type', { enum: NOTIF_TYPES }).notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  audience: text('audience').notNull().default('all'),
  dedupeKey: text('dedupe_key').unique(),
  createdAt: text('created_at').notNull(),
});

export const notificationReads = pgTable(
  'notification_reads',
  {
    notificationId: text('notification_id').notNull().references(() => notifications.id, { onDelete: 'cascade' }),
    userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    readAt: text('read_at').notNull(),
  },
  (t) => [primaryKey({ columns: [t.notificationId, t.userId] })],
);
