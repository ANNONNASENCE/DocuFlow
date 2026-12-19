import React, { createContext, useContext, useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { Button, Dialog, HelperText, Portal, Text, TextInput, useTheme } from 'react-native-paper';
import * as DocumentPicker from 'expo-document-picker';
import { downloadLink, useApprove, useDocument, useReject, useSubmitDoc, useSubmitRevision, useCreateUser } from '../api/hooks';
import { CATEGORIES, ROLES, type Category, type Doc, type PickedFile, type Role } from '../api/types';
import { FilterChips, StatusChip, errMsg, fmtDate, useSnack } from './ui';

type Actions = {
  openDetail: (id: string) => void;
  openUpload: () => void;
  openRevision: (d: Doc) => void;
  openReject: (d: Doc) => void;
  openUser: () => void;
  approve: (d: Doc) => void;
};
const Ctx = createContext<Actions>(null as never);
export const useDialogs = () => useContext(Ctx);

type Mode = { kind: 'detail'; id: string } | { kind: 'doc'; base?: Doc } | { kind: 'reject'; doc: Doc } | { kind: 'user' } | null;

export function DialogHost({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<Mode>(null);
  const snack = useSnack();
  const approveM = useApprove();
  const close = () => setMode(null);
  const actions: Actions = {
    openDetail: (id) => setMode({ kind: 'detail', id }),
    openUpload: () => setMode({ kind: 'doc' }),
    openRevision: (base) => setMode({ kind: 'doc', base }),
    openReject: (doc) => setMode({ kind: 'reject', doc }),
    openUser: () => setMode({ kind: 'user' }),
    approve: (d) => approveM.mutate(d.id, {
      onSuccess: () => snack(`${d.number} (${d.version}) disetujui`),
      onError: (e) => snack(errMsg(e)),
    }),
  };
  return (
    <Ctx.Provider value={actions}>
      {children}
      <Portal>
        {mode?.kind === 'detail' && <DetailDialog id={mode.id} onClose={close} />}
        {mode?.kind === 'doc' && <DocDialog base={mode.base} onClose={close} />}
        {mode?.kind === 'reject' && <RejectDialog doc={mode.doc} onClose={close} />}
        {mode?.kind === 'user' && <UserDialog onClose={close} />}
      </Portal>
    </Ctx.Provider>
  );
}

const Row = ({ k, v }: { k: string; v?: React.ReactNode }) => (
  <View style={{ flexDirection: 'row', gap: 12, paddingVertical: 4 }}>
    <Text variant="labelLarge" style={{ width: 110, opacity: 0.7 }}>{k}</Text>
    <View style={{ flex: 1 }}>{typeof v === 'string' || v == null ? <Text variant="bodyMedium">{v || '—'}</Text> : v}</View>
  </View>
);

function DetailDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { data: d } = useDocument(id);
  const snack = useSnack();
  const download = async () => {
    try { await Linking.openURL((await downloadLink(id)).url); } catch (e) { snack(errMsg(e)); }
  };
  return (
    <Dialog visible onDismiss={onClose} style={{ maxWidth: 560, width: '92%', alignSelf: 'center' }}>
      <Dialog.Title>{d ? `${d.number} · ${d.version}` : 'Memuat…'}</Dialog.Title>
      <Dialog.ScrollArea style={{ paddingHorizontal: 24 }}>
        {d && (
          <View style={{ paddingVertical: 8 }}>
            <Text variant="titleMedium" style={{ marginBottom: 8 }}>{d.title}</Text>
            <Row k="Status" v={<StatusChip status={d.status} />} />
            <Row k="Kategori" v={d.category} />
            <Row k="Departemen" v={d.dept} />
            <Row k="Berlaku s/d" v={fmtDate(d.expiryDate)} />
            <Row k="File" v={d.fileName ? (d.hasFile ? d.fileName : `${d.fileName} (tidak tersimpan di server)`) : 'Belum ada file'} />
            <Row k="Diajukan oleh" v={d.submittedByName} />
            {d.reviewedByName && <Row k="Ditinjau oleh" v={`${d.reviewedByName} · ${fmtDate(d.reviewedAt!)}`} />}
            {d.reviewReason && <Row k="Alasan" v={d.reviewReason} />}
            <Row k="Catatan revisi" v={d.note} />
          </View>
        )}
      </Dialog.ScrollArea>
      <Dialog.Actions>
        {d?.hasFile && <Button icon="download" onPress={download}>Unduh</Button>}
        <Button onPress={onClose}>Tutup</Button>
      </Dialog.Actions>
    </Dialog>
  );
}

function DocDialog({ base, onClose }: { base?: Doc; onClose: () => void }) {
  const t = useTheme();
  const snack = useSnack();
  const create = useSubmitDoc();
  const revise = useSubmitRevision();
  const [f, setF] = useState({
    number: base?.number ?? '', title: base?.title ?? '', category: (base?.category ?? 'SOP') as Category, dept: base?.dept ?? '',
    expiryDate: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10), note: '',
  });
  const [file, setFile] = useState<PickedFile>();
  const [err, setErr] = useState('');
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const busy = create.isPending || revise.isPending;

  const pick = async () => {
    const r = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
      copyToCacheDirectory: true,
    });
    if (!r.canceled && r.assets[0]) {
      const a = r.assets[0];
      setFile({ name: a.name, uri: a.uri, mimeType: a.mimeType, file: Platform.OS === 'web' ? a.file : undefined });
    }
  };
  const submit = () => {
    setErr('');
    const input = { ...f, file };
    const opts = {
      onSuccess: (d: Doc) => { snack(`${d.number} (${d.version}) berhasil diajukan`); onClose(); },
      onError: (e: unknown) => setErr(errMsg(e)),
    };
    if (base) revise.mutate({ id: base.id, input }, opts);
    else create.mutate(input, opts);
  };

  return (
    <Dialog visible onDismiss={busy ? undefined : onClose} style={{ maxWidth: 560, width: '92%', alignSelf: 'center' }}>
      <Dialog.Title>{base ? `Ajukan Revisi (${base.number})` : 'Upload Dokumen Baru'}</Dialog.Title>
      <Dialog.ScrollArea style={{ paddingHorizontal: 24, maxHeight: 460 }}>
        <View style={{ gap: 12, paddingVertical: 8 }}>
          <TextInput mode="outlined" label="Nomor Dokumen" value={f.number} onChangeText={set('number')} disabled={!!base} autoCapitalize="characters" placeholder="SOP-QA-002" />
          <TextInput mode="outlined" label="Judul Dokumen" value={f.title} onChangeText={set('title')} />
          <View style={{ gap: 6 }}>
            <Text variant="labelMedium" style={{ color: t.colors.onSurfaceVariant }}>Kategori</Text>
            <FilterChips value={f.category} options={CATEGORIES.map((c) => ({ value: c, label: c }))} onChange={(c) => set('category')(c)} />
          </View>
          <TextInput mode="outlined" label="Departemen" value={f.dept} onChangeText={set('dept')} />
          <TextInput mode="outlined" label="Berlaku Sampai (YYYY-MM-DD)" value={f.expiryDate} onChangeText={set('expiryDate')} />
          <View style={{ gap: 4 }}>
            <Button mode="outlined" icon="paperclip" onPress={pick}>{file ? file.name : 'Pilih file (PDF, DOCX, XLSX)'}</Button>
            <HelperText type="info" visible>Maksimal 10 MB. Opsional.</HelperText>
          </View>
          <TextInput mode="outlined" label="Catatan / Ringkasan Revisi" value={f.note} onChangeText={set('note')} multiline numberOfLines={3} />
          <HelperText type="error" visible={!!err}>{err}</HelperText>
        </View>
      </Dialog.ScrollArea>
      <Dialog.Actions>
        <Button onPress={onClose} disabled={busy}>Batal</Button>
        <Button mode="contained" onPress={submit} loading={busy} disabled={busy}>Ajukan</Button>
      </Dialog.Actions>
    </Dialog>
  );
}

function RejectDialog({ doc, onClose }: { doc: Doc; onClose: () => void }) {
  const snack = useSnack();
  const reject = useReject();
  const [reason, setReason] = useState('');
  return (
    <Dialog visible onDismiss={onClose} style={{ maxWidth: 480, width: '92%', alignSelf: 'center' }}>
      <Dialog.Title>Tolak {doc.number} ({doc.version})?</Dialog.Title>
      <Dialog.Content>
        <TextInput mode="outlined" label="Alasan (opsional)" value={reason} onChangeText={setReason} multiline numberOfLines={3} />
      </Dialog.Content>
      <Dialog.Actions>
        <Button onPress={onClose}>Batal</Button>
        <Button textColor={useTheme().colors.error} loading={reject.isPending}
          onPress={() => reject.mutate({ id: doc.id, reason: reason.trim() || undefined }, {
            onSuccess: () => { snack(`${doc.number} dikembalikan untuk revisi`); onClose(); },
            onError: (e) => snack(errMsg(e)),
          })}>Tolak</Button>
      </Dialog.Actions>
    </Dialog>
  );
}

function UserDialog({ onClose }: { onClose: () => void }) {
  const snack = useSnack();
  const create = useCreateUser();
  const [f, setF] = useState({ name: '', email: '', password: '', dept: '', role: 'Viewer' as Role });
  const [err, setErr] = useState('');
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  return (
    <Dialog visible onDismiss={onClose} style={{ maxWidth: 520, width: '92%', alignSelf: 'center' }}>
      <Dialog.Title>Tambah Pengguna Baru</Dialog.Title>
      <Dialog.ScrollArea style={{ paddingHorizontal: 24, maxHeight: 460 }}>
        <View style={{ gap: 12, paddingVertical: 8 }}>
          <TextInput mode="outlined" label="Nama Lengkap" value={f.name} onChangeText={set('name')} />
          <TextInput mode="outlined" label="Email Perusahaan" value={f.email} onChangeText={set('email')} autoCapitalize="none" keyboardType="email-address" />
          <TextInput mode="outlined" label="Password awal (min. 8 karakter)" value={f.password} onChangeText={set('password')} secureTextEntry />
          <TextInput mode="outlined" label="Departemen" value={f.dept} onChangeText={set('dept')} />
          <FilterChips value={f.role} options={ROLES.map((r) => ({ value: r, label: r }))} onChange={(r) => set('role')(r)} />
          <HelperText type="error" visible={!!err}>{err}</HelperText>
        </View>
      </Dialog.ScrollArea>
      <Dialog.Actions>
        <Button onPress={onClose}>Batal</Button>
        <Button mode="contained" loading={create.isPending}
          onPress={() => create.mutate(f, {
            onSuccess: () => { snack(`Pengguna ${f.name} ditambahkan`); onClose(); },
            onError: (e) => setErr(errMsg(e)),
          })}>Simpan</Button>
      </Dialog.Actions>
    </Dialog>
  );
}
