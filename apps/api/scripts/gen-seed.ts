// Menghasilkan drizzle/seed.sql (data demo dari prototipe HTML). SQL-nya valid untuk D1 maupun Postgres.
// Semua akun demo memakai password "password123" — HAPUS data ini di produksi.
import { writeFileSync } from 'node:fs';
import { hashPassword } from '../src/lib/crypto';

const q = (s: string | null) => (s === null ? 'NULL' : `'${s.replace(/'/g, "''")}'`);
const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
const hash = await hashPassword('password123');

const users = [
  ['u-lucky', 'Lucky Andriansyah', 'lucky@ommerdd.com', 'Admin', 'IT', true],
  ['u-siti', 'Siti Rahma', 'siti.rahma@perusahaan.co.id', 'Approver', 'Quality Assurance', true],
  ['u-dimas', 'Dimas Pratama', 'dimas@perusahaan.co.id', 'Editor', 'Produksi', true],
  ['u-ayu', 'Ayu Lestari', 'ayu.l@perusahaan.co.id', 'Viewer', 'HRD', false],
] as const;

// [id, number, title, category, dept, version, status, expiry, file, note, submitter]
const docs = [
  ['d1', 'SOP-QA-001', 'Pengendalian Dokumen dan Rekaman Mutu', 'SOP', 'Quality Assurance', 'v2.0', 'Active', day(180), 'SOP-QA-001_v2.0.pdf', 'Pembaruan alur distribusi digital ISO 9001.', 'u-dimas'],
  ['d2', 'CERT-K3-012', 'Sertifikat Kelaikan Alat Angkat & Angkut', 'Sertifikat', 'HSE', 'v1.0', 'Active', day(14), 'CERT-K3-012_v1.0.pdf', 'Sertifikasi tahunan dari Disnaker.', 'u-lucky'],
  ['d3', 'KTR-IT-004', 'Kontrak Lisensi Cloud Server & Backup', 'Kontrak', 'IT', 'v1.0', 'Active', day(-5), 'KTR-IT-004_v1.0.pdf', 'Perjanjian sewa server tahunan.', 'u-lucky'],
  ['d4', 'WI-PRD-009', 'Instruksi Kerja Kalibrasi Sensor Suhu', 'WI', 'Produksi', 'v1.1', 'Pending', day(365), 'WI-PRD-009_v1.1.docx', 'Revisi toleransi suhu dari ±2°C menjadi ±1°C.', 'u-dimas'],
  ['d5', 'SOP-QA-001', 'Pengendalian Dokumen dan Rekaman Mutu', 'SOP', 'Quality Assurance', 'v1.0', 'Obsolete', day(-100), 'SOP-QA-001_v1.0.pdf', 'Rilis awal sistem dokumen manual.', 'u-dimas'],
  ['d6', 'FRM-HRD-003', 'Formulir Permintaan Pelatihan Karyawan', 'Form', 'HRD', 'v1.0', 'Pending', day(250), 'FRM-HRD-003_v1.0.xlsx', 'Penambahan kolom evaluasi pasca pelatihan.', 'u-dimas'],
] as const;

const logs = [
  ['Upload Revisi', 'WI-PRD-009 (v1.1) diajukan untuk persetujuan', 'u-dimas', 'Dimas Pratama', 60],
  ['Upload Baru', 'FRM-HRD-003 (v1.0) diajukan untuk persetujuan', 'u-dimas', 'Dimas Pratama', 120],
  ['Disetujui', 'SOP-QA-001 (v2.0) disetujui & berstatus Active', 'u-siti', 'Siti Rahma', 1600],
  ['Upload Baru', 'CERT-K3-012 (v1.0) diunggah ke sistem', 'u-lucky', 'Lucky Andriansyah', 2900],
] as const;

const sql: string[] = [];
for (const [id, name, email, role, dept, active] of users)
  sql.push(`INSERT INTO users (id,name,email,password_hash,role,dept,active,created_at) VALUES (${q(id)},${q(name)},${q(email)},${q(hash)},${q(role)},${q(dept)},${active ? 'TRUE' : 'FALSE'},${q(ago(5000))});`);
docs.forEach(([id, number, title, category, dept, version, status, exp, file, note, by], i) =>
  sql.push(`INSERT INTO documents (id,number,title,category,dept,version,status,expiry_date,file_name,file_key,note,submitted_by,submitted_by_name,created_at) VALUES (${q(id)},${q(number)},${q(title)},${q(category)},${q(dept)},${q(version)},${q(status)},${q(exp)},${q(file)},NULL,${q(note)},${q(by)},${q(users.find((u) => u[0] === by)![1])},${q(ago(4000 - i * 500))});`));
logs.forEach(([action, detail, uid, uname, min], i) =>
  sql.push(`INSERT INTO audit_logs (id,action,detail,user_id,user_name,created_at) VALUES (${q('l' + i)},${q(action)},${q(detail)},${q(uid)},${q(uname)},${q(ago(min))});`));
sql.push(
  `INSERT INTO notifications (id,type,title,description,audience,dedupe_key,created_at) VALUES ('n1','approval','Menunggu Approval: WI-PRD-009 (v1.1)','Revisi toleransi suhu diajukan oleh Produksi.','reviewers',NULL,${q(ago(10))});`,
  `INSERT INTO notifications (id,type,title,description,audience,dedupe_key,created_at) VALUES ('n2','info','Dokumen Dirilis: SOP-QA-001 (v2.0)','Dokumen resmi telah aktif dan v1.0 diarsipkan.','all',NULL,${q(ago(1400))});`,
);
// Notifikasi kedaluwarsa dibuat oleh pemindai: POST /api/jobs/expiry-scan (atau Cron Trigger).

writeFileSync(new URL('../drizzle/seed.sql', import.meta.url), sql.join('\n') + '\n');
console.log(`seed.sql: ${sql.length} statement`);
