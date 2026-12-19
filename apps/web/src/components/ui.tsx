import React, { createContext, useCallback, useContext, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions, type ViewStyle } from 'react-native';
import { Chip, Icon, Snackbar, Text, useTheme } from 'react-native-paper';
import Svg, { Circle, G } from 'react-native-svg';
import { statusColors, statusLabel } from '../theme';

export const useWide = () => useWindowDimensions().width >= 1024;
export const errMsg = (e: unknown) => (e instanceof Error ? e.message : 'Terjadi kesalahan');

// ---------- tanggal ----------
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const fmtDate = (s: string) => { const d = new Date(s); return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };
export const daysLeft = (ymd: string) => Math.round((Date.parse(ymd) - Date.parse(new Date().toISOString().slice(0, 10))) / 86400000);
export const timeAgo = (iso: string) => {
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (m < 1) return 'Baru saja';
  if (m < 60) return `${m} menit lalu`;
  if (m < 1440) return `${Math.round(m / 60)} jam lalu`;
  if (m < 43200) return `${Math.round(m / 1440)} hari lalu`;
  return fmtDate(iso);
};
export const verKey = (v: string) => { const [a, b] = v.slice(1).split('.').map(Number); return a * 1000 + b; };

// ---------- snackbar ----------
const SnackCtx = createContext<(msg: string) => void>(() => {});
export const useSnack = () => useContext(SnackCtx);
export function SnackProvider({ children }: { children: React.ReactNode }) {
  const [msg, setMsg] = useState('');
  const show = useCallback((m: string) => setMsg(m), []);
  return (
    <SnackCtx.Provider value={show}>
      {children}
      <Snackbar visible={!!msg} onDismiss={() => setMsg('')} duration={3500} action={{ label: 'Tutup' }}>{msg}</Snackbar>
    </SnackCtx.Provider>
  );
}

// ---------- layout ----------
export function Screen({ children, onRefresh, refreshing }: { children: React.ReactNode; onRefresh?: () => void; refreshing?: boolean }) {
  return (
    <ScrollView
      contentContainerStyle={s.screen}
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} /> : undefined}
      keyboardShouldPersistTaps="handled"
    >
      <View style={s.inner}>{children}</View>
    </ScrollView>
  );
}
export const Grid = ({ children, min = 300, style }: { children: React.ReactNode; min?: number; style?: ViewStyle }) => (
  <View style={[s.grid, style]}>
    {React.Children.toArray(children).map((c, i) => <View key={i} style={{ flexGrow: 1, flexBasis: min, minWidth: Math.min(min, 280), maxWidth: '100%' }}>{c}</View>)}
  </View>
);
export function Empty({ icon = 'file-search-outline', text }: { icon?: string; text: string }) {
  const t = useTheme();
  return (
    <View style={s.empty}>
      <Icon source={icon} size={40} color={t.colors.outline} />
      <Text variant="bodyMedium" style={{ color: t.colors.onSurfaceVariant, textAlign: 'center' }}>{text}</Text>
    </View>
  );
}
export const Section = ({ title, right }: { title: string; right?: React.ReactNode }) => (
  <View style={s.sectionRow}>
    <Text variant="titleMedium" style={{ flex: 1 }}>{title}</Text>
    {right}
  </View>
);

// ---------- chip ----------
export function StatusChip({ status }: { status: string }) {
  const t = useTheme();
  const [bg, fg] = statusColors(t, status);
  return <Chip compact style={{ backgroundColor: bg, alignSelf: 'flex-start' }} textStyle={{ color: fg, fontSize: 12 }}>{statusLabel(status)}</Chip>;
}
export function FilterChips<T extends string>({ value, options, onChange, label }: {
  value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label?: string;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, alignItems: 'center' }}>
      {label ? <Text variant="labelMedium" style={{ opacity: 0.7 }}>{label}</Text> : null}
      {options.map((o) => <Chip key={o.value} selected={value === o.value} showSelectedOverlay onPress={() => onChange(o.value)}>{o.label}</Chip>)}
    </ScrollView>
  );
}

// ---------- donat ----------
export function DonutChart({ data }: { data: { label: string; value: number }[] }) {
  const t = useTheme();
  const palette = [t.colors.primary, t.colors.tertiary, t.colors.secondary, t.colors.error, t.colors.outline];
  const total = data.reduce((a, d) => a + d.value, 0);
  const R = 54, C = 2 * Math.PI * R;
  let acc = 0;
  return (
    <View style={{ alignItems: 'center', gap: 16 }}>
      <Svg width={160} height={160} viewBox="0 0 160 160">
        <G rotation={-90} origin="80, 80">
          <Circle cx={80} cy={80} r={R} stroke={t.colors.surfaceVariant} strokeWidth={22} fill="none" />
          {total > 0 && data.map((d, i) => {
            const len = (d.value / total) * C;
            const el = <Circle key={d.label} cx={80} cy={80} r={R} stroke={palette[i % palette.length]} strokeWidth={22} fill="none"
              strokeDasharray={`${Math.max(len - 2, 0)} ${C}`} strokeDashoffset={-acc} />;
            acc += len;
            return el;
          })}
        </G>
      </Svg>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }}>
        {data.map((d, i) => (
          <View key={d.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: palette[i % palette.length] }} />
            <Text variant="labelMedium">{d.label} · {d.value}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { padding: 16, paddingBottom: 112, alignItems: 'center' },
  inner: { width: '100%', maxWidth: 1180, gap: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  empty: { alignItems: 'center', gap: 8, padding: 40 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
