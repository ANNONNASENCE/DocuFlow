import React from 'react';
import { View } from 'react-native';
import { Card, Icon, List, Text, useTheme } from 'react-native-paper';
import { useDashboard } from '../api/hooks';
import { DonutChart, Empty, Grid, Screen, Section, daysLeft, fmtDate, timeAgo } from '../components/ui';

export default function Dashboard({ go }: { go: (r: string) => void }) {
  const t = useTheme();
  const { data, refetch, isRefetching } = useDashboard();
  const st = data?.stats;
  const stats = [
    { label: 'Dokumen Aktif', v: st?.active, icon: 'file-check-outline', bg: t.colors.tertiaryContainer, fg: t.colors.onTertiaryContainer, to: 'library' },
    { label: 'Menunggu Approval', v: st?.pending, icon: 'clock-outline', bg: t.colors.primaryContainer, fg: t.colors.onPrimaryContainer, to: 'approvals' },
    { label: 'Total Pengguna', v: st?.users, icon: 'account-group-outline', bg: t.colors.secondaryContainer, fg: t.colors.onSecondaryContainer, to: 'users' },
    { label: 'Peringatan Baru', v: st?.alerts, icon: 'bell-alert-outline', bg: t.colors.errorContainer, fg: t.colors.onErrorContainer, to: 'notifications' },
  ];
  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      <Grid min={220}>
        {stats.map((s) => (
          <Card key={s.label} mode="contained" style={{ backgroundColor: s.bg }} onPress={() => go(s.to)}>
            <Card.Content style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View>
                <Text variant="labelLarge" style={{ color: s.fg }}>{s.label}</Text>
                <Text variant="displaySmall" style={{ color: s.fg }}>{s.v ?? '–'}</Text>
              </View>
              <Icon source={s.icon} size={36} color={s.fg} />
            </Card.Content>
          </Card>
        ))}
      </Grid>

      <Grid min={380}>
        <Card mode="outlined">
          <Card.Content style={{ gap: 8 }}>
            <Section title="Aktivitas Terbaru" />
            {data?.recentLogs.length ? data.recentLogs.map((l) => (
              <List.Item key={l.id} title={`${l.action}: ${l.detail}`} titleNumberOfLines={3} description={`${l.userName} · ${timeAgo(l.createdAt)}`}
                left={(p) => <List.Icon {...p} icon="history" />} style={{ paddingHorizontal: 0 }} />
            )) : <Empty text="Belum ada aktivitas." />}
          </Card.Content>
        </Card>
        <Card mode="outlined">
          <Card.Content style={{ gap: 12 }}>
            <Section title="Distribusi Kategori" />
            {data?.categories.length
              ? <DonutChart data={data.categories.map((c) => ({ label: c.category, value: c.count }))} />
              : <Empty text="Belum ada dokumen." />}
          </Card.Content>
        </Card>
      </Grid>

      {!!data?.expiring.length && (
        <Card mode="outlined">
          <Card.Content style={{ gap: 4 }}>
            <Section title="Masa Berlaku Segera Berakhir" />
            {data.expiring.map((d) => {
              const n = daysLeft(d.expiryDate);
              return (
                <List.Item key={d.id} title={`${d.number} (${d.version})`} description={`${d.title} · ${fmtDate(d.expiryDate)}`}
                  left={(p) => <List.Icon {...p} icon={n < 0 ? 'alert-circle' : 'alert'} color={n < 0 ? t.colors.error : t.colors.primary} />}
                  right={() => <Text variant="labelLarge" style={{ alignSelf: 'center', color: n < 0 ? t.colors.error : t.colors.primary }}>
                    {n < 0 ? `Lewat ${-n} hari` : `${n} hari lagi`}</Text>}
                  onPress={() => go('library')} style={{ paddingHorizontal: 0 }} />
              );
            })}
          </Card.Content>
        </Card>
      )}
    </Screen>
  );
}
