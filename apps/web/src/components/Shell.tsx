import React, { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Appbar, Avatar, Badge, Divider, Drawer, FAB, Menu, Text, useTheme } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDashboard } from '../api/hooks';
import { useAuth } from '../auth';
import Dashboard from '../screens/Dashboard';
import { Approvals, Library, Search, Versioning } from '../screens/Documents';
import { Logs, Notifications, Users } from '../screens/Admin';
import { useDialogs } from './dialogs';
import { useWide } from './ui';

const ROUTES = {
  dashboard: ['Dashboard', 'Ringkasan dokumen dan aktivitas', 'view-dashboard-outline'],
  library: ['Document Library', 'Penyimpanan dan kategorisasi dokumen', 'folder-outline'],
  versioning: ['Document Versioning', 'Pengelolaan revisi dokumen', 'source-branch'],
  approvals: ['Approval Workflow', 'Persetujuan dokumen', 'check-decagram-outline'],
  search: ['Document Search', 'Pencarian dokumen lanjutan', 'magnify'],
  users: ['User Management', 'Pengelolaan pengguna', 'account-group-outline'],
  logs: ['Activity Logs', 'Riwayat aktivitas', 'history'],
  notifications: ['Notifications', 'Pemberitahuan perubahan dan approval', 'bell-outline'],
} as const;
type Route = keyof typeof ROUTES;
const KEYS = Object.keys(ROUTES) as Route[];

const fromHash = (): Route => {
  const h = Platform.OS === 'web' ? window.location.hash.replace('#', '') : '';
  return (KEYS as string[]).includes(h) ? (h as Route) : 'dashboard';
};

export default function Shell() {
  const t = useTheme();
  const wide = useWide();
  const insets = useSafeAreaInsets();
  const { user, logout, can } = useAuth();
  const dlg = useDialogs();
  const { data: dash } = useDashboard();
  const [route, setRoute] = useState<Route>(fromHash);
  const [drawer, setDrawer] = useState(false);
  const [menu, setMenu] = useState(false);

  const go = (r: string) => { setRoute(r as Route); setDrawer(false); };
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    if (window.location.hash !== `#${route}`) window.history.replaceState(null, '', `#${route}`);
    const on = () => setRoute(fromHash());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, [route]);

  const badge = { approvals: dash?.stats.pending, notifications: dash?.stats.alerts } as Partial<Record<Route, number>>;
  const nav = (
    <View style={{ flex: 1, paddingTop: wide ? 16 : insets.top + 12, paddingHorizontal: 12 }}>
      <View style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 2 }}>
        <Text variant="titleLarge" style={{ fontWeight: '700' }}>DocuFlow</Text>
        <Text variant="labelSmall" style={{ color: t.colors.primary, fontStyle: 'italic' }}>Smart Document Management</Text>
      </View>
      {KEYS.filter((k) => k !== 'users' || can('Admin')).map((k) => (
        <Drawer.Item key={k} label={ROUTES[k][0]} icon={ROUTES[k][2]} active={route === k} onPress={() => go(k)}
          right={() => (badge[k] ? <Badge style={{ alignSelf: 'center' }}>{badge[k]}</Badge> : null)} />
      ))}
      <View style={{ flex: 1 }} />
      <Divider />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 }}>
        <Avatar.Text size={36} label={(user?.name ?? '?').split(' ').map((w) => w[0]).slice(0, 2).join('')} />
        <View style={{ flex: 1 }}>
          <Text variant="labelLarge" numberOfLines={1}>{user?.name}</Text>
          <Text variant="labelSmall" style={{ opacity: 0.7 }}>{user?.role} · {user?.dept}</Text>
        </View>
      </View>
    </View>
  );

  const [title, subtitle] = ROUTES[route];
  const fab = route === 'library' && can('Admin', 'Editor');
  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: t.colors.background }}>
      {wide && <View style={{ width: 288, backgroundColor: t.colors.elevation.level1 }}>{nav}</View>}
      <View style={{ flex: 1 }}>
        <Appbar.Header mode="small" elevated={false} style={{ backgroundColor: t.colors.background }}>
          {!wide && <Appbar.Action icon="menu" accessibilityLabel="Buka menu" onPress={() => setDrawer(true)} />}
          <Appbar.Content title={title} subtitle={subtitle} />
          <View>
            <Appbar.Action icon="bell-outline" accessibilityLabel="Notifikasi" onPress={() => go('notifications')} />
            {!!dash?.stats.alerts && <Badge size={8} style={{ position: 'absolute', top: 10, right: 10 }} />}
          </View>
          <Menu visible={menu} onDismiss={() => setMenu(false)} anchor={<Appbar.Action icon="account-circle-outline" accessibilityLabel="Akun" onPress={() => setMenu(true)} />}>
            <Menu.Item title={user?.email ?? ''} disabled leadingIcon="email-outline" />
            <Divider />
            <Menu.Item title="Keluar" leadingIcon="logout" onPress={() => { setMenu(false); void logout(); }} />
          </Menu>
        </Appbar.Header>
        <View style={{ flex: 1 }}>
          {route === 'dashboard' && <Dashboard go={go} />}
          {route === 'library' && <Library />}
          {route === 'versioning' && <Versioning />}
          {route === 'approvals' && <Approvals />}
          {route === 'search' && <Search />}
          {route === 'users' && <Users />}
          {route === 'logs' && <Logs />}
          {route === 'notifications' && <Notifications />}
        </View>
        {fab && <FAB icon="upload" label="Upload Dokumen" style={[s.fab, { bottom: 16 + insets.bottom }]} onPress={dlg.openUpload} />}
      </View>
      {!wide && <ModalDrawer open={drawer} onClose={() => setDrawer(false)}>{nav}</ModalDrawer>}
    </View>
  );
}

function ModalDrawer({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  const t = useTheme();
  const x = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(open);
  useEffect(() => {
    if (open) setMounted(true);
    Animated.timing(x, { toValue: open ? 1 : 0, duration: 220, useNativeDriver: Platform.OS !== 'web' }).start(({ finished }) => finished && !open && setMounted(false));
  }, [open, x]);
  if (!mounted) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: t.colors.backdrop, opacity: x }]}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Tutup menu" />
      </Animated.View>
      <Animated.View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: 300, maxWidth: '85%', backgroundColor: t.colors.elevation.level1,
        borderTopRightRadius: 16, borderBottomRightRadius: 16, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [-320, 0] }) }] }}>
        {children}
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({ fab: { position: 'absolute', right: 16 } });
