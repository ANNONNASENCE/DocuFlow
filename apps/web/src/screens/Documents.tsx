import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { Button, Card, Chip, Searchbar, Text, useTheme } from 'react-native-paper';
import { useDocuments, type DocFilter } from '../api/hooks';
import { CATEGORIES, STATUSES, type Category, type Doc, type Status } from '../api/types';
import { useAuth } from '../auth';
import { DocCard } from '../components/DocCard';
import { useDialogs } from '../components/dialogs';
import { Empty, FilterChips, Grid, Screen, Section, StatusChip, fmtDate, verKey } from '../components/ui';

export function Library() {
  const [category, setCategory] = useState<Category | 'ALL'>('ALL');
  const { data: all, refetch, isRefetching } = useDocuments();
  const list = useMemo(() => (all ?? []).filter((d) => category === 'ALL' || d.category === category), [all, category]);
  const counts = (c: Category) => (all ?? []).filter((d) => d.category === c && d.status !== 'Obsolete').length;
  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      <FilterChips value={category} onChange={setCategory}
        options={[{ value: 'ALL', label: `Semua (${all?.length ?? 0})` }, ...CATEGORIES.map((c) => ({ value: c, label: `${c} (${counts(c)})` }))]} />
      {list.length ? <Grid>{list.map((d) => <DocCard key={d.id} d={d} />)}</Grid> : <Empty text="Tidak ada dokumen pada kategori ini." />}
    </Screen>
  );
}

export function Versioning() {
  const { can } = useAuth();
  const dlg = useDialogs();
  const t = useTheme();
  const { data, refetch, isRefetching } = useDocuments();
  const groups = useMemo(() => {
    const m = new Map<string, Doc[]>();
    (data ?? []).forEach((d) => m.set(d.number, [...(m.get(d.number) ?? []), d]));
    return [...m.values()].map((v) => v.sort((a, b) => verKey(b.version) - verKey(a.version)));
  }, [data]);
  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      {groups.length ? <Grid min={420}>{groups.map((items) => {
        const head = items[0];
        const canRevise = can('Admin', 'Editor') && !items.some((i) => i.status === 'Pending');
        const base = items.find((i) => i.status === 'Active' || i.status === 'Rejected');
        return (
          <Card key={head.number} mode="outlined">
            <Card.Content style={{ gap: 10 }}>
              <View>
                <Text variant="titleMedium">{head.number}</Text>
                <Text variant="bodySmall" style={{ opacity: 0.7 }}>{head.title}</Text>
              </View>
              {items.map((v) => (
                <Card key={v.id} mode="contained" style={{ backgroundColor: t.colors.surfaceVariant }} onPress={() => dlg.openDetail(v.id)}>
                  <Card.Content style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
                    <Chip compact textStyle={{ fontFamily: 'monospace' }}>{v.version}</Chip>
                    <View style={{ flex: 1 }}>
                      <Text variant="bodyMedium">{v.note}</Text>
                      <Text variant="bodySmall" style={{ opacity: 0.7 }}>Berlaku s/d {fmtDate(v.expiryDate)} · {v.dept}</Text>
                    </View>
                    <StatusChip status={v.status} />
                  </Card.Content>
                </Card>
              ))}
            </Card.Content>
            {canRevise && base && <Card.Actions><Button icon="plus" onPress={() => dlg.openRevision(base)}>Ajukan Revisi Baru</Button></Card.Actions>}
          </Card>
        );
      })}</Grid> : <Empty text="Belum ada dokumen." />}
    </Screen>
  );
}

export function Approvals() {
  const { can } = useAuth();
  const dlg = useDialogs();
  const t = useTheme();
  const { data, refetch, isRefetching } = useDocuments({ status: 'Pending' });
  const reviewer = can('Admin', 'Approver');
  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      {!reviewer && <Text variant="bodyMedium" style={{ color: t.colors.onSurfaceVariant }}>Anda dapat melihat antrean, tetapi hanya Approver atau Admin yang dapat memprosesnya.</Text>}
      {data?.length ? <Grid>{data.map((d) => (
        <Card key={d.id} mode="outlined">
          <Card.Content style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Chip compact textStyle={{ fontFamily: 'monospace' }}>{d.number} · {d.version}</Chip>
              <Text variant="labelMedium" style={{ opacity: 0.7 }}>{d.category} · {d.dept}</Text>
            </View>
            <Text variant="titleMedium">{d.title}</Text>
            <Card mode="contained" style={{ backgroundColor: t.colors.surfaceVariant }}>
              <Card.Content><Text variant="bodySmall">“{d.note}”</Text></Card.Content>
            </Card>
            <Text variant="bodySmall" style={{ opacity: 0.7 }}>Diajukan oleh {d.submittedByName ?? '—'}</Text>
          </Card.Content>
          <Card.Actions>
            <Button onPress={() => dlg.openDetail(d.id)}>Detail</Button>
            {reviewer && <>
              <Button textColor={t.colors.error} icon="close" onPress={() => dlg.openReject(d)}>Tolak</Button>
              <Button mode="contained" icon="check" onPress={() => dlg.approve(d)}>Setujui</Button>
            </>}
          </Card.Actions>
        </Card>
      ))}</Grid> : <Empty icon="check-all" text="Semua dokumen telah ditinjau. Tidak ada antrean approval." />}
    </Screen>
  );
}

export function Search() {
  const [q, setQ] = useState('');
  const [dq, setDq] = useState('');
  const [f, setF] = useState<{ category: Category | 'ALL'; status: Status | 'ALL'; dept: string }>({ category: 'ALL', status: 'ALL', dept: 'ALL' });
  useEffect(() => { const h = setTimeout(() => setDq(q), 250); return () => clearTimeout(h); }, [q]);
  const filter: DocFilter = { q: dq, ...f };
  const { data, isFetching } = useDocuments(filter);
  const { data: all } = useDocuments();
  const depts = useMemo(() => [...new Set((all ?? []).map((d) => d.dept))].sort(), [all]);
  return (
    <Screen>
      <Searchbar placeholder="Cari nomor, judul, departemen, atau catatan revisi…" value={q} onChangeText={setQ} loading={isFetching} />
      <FilterChips label="Kategori" value={f.category} onChange={(category) => setF({ ...f, category })}
        options={[{ value: 'ALL', label: 'Semua' }, ...CATEGORIES.map((c) => ({ value: c, label: c }))]} />
      <FilterChips label="Status" value={f.status} onChange={(status) => setF({ ...f, status })}
        options={[{ value: 'ALL', label: 'Semua' }, ...STATUSES.map((s) => ({ value: s, label: s }))]} />
      <FilterChips label="Dept" value={f.dept} onChange={(dept) => setF({ ...f, dept })}
        options={[{ value: 'ALL', label: 'Semua' }, ...depts.map((d) => ({ value: d, label: d }))]} />
      <Section title={`Menampilkan ${data?.length ?? 0} hasil`} />
      {data?.length ? <Grid min={340}>{data.map((d) => <DocCard key={d.id} d={d} compact />)}</Grid> : <Empty text="Tidak ada dokumen yang cocok." />}
    </Screen>
  );
}
