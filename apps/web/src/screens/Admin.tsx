import React, { useState } from 'react';
import { View } from 'react-native';
import { Avatar, Button, Card, Chip, Divider, Icon, List, Menu, Switch, Text, useTheme } from 'react-native-paper';
import { useLogs, useNotifications, usePatchUser, useReadAll, useReadNotif, useUsers } from '../api/hooks';
import { ROLES, type User } from '../api/types';
import { useAuth } from '../auth';
import { useDialogs } from '../components/dialogs';
import { Empty, Grid, Screen, errMsg, timeAgo, useSnack } from '../components/ui';

function UserCard({ u, self }: { u: User; self: boolean }) {
  const [menu, setMenu] = useState(false);
  const patch = usePatchUser();
  const snack = useSnack();
  const run = (p: Partial<User>) => patch.mutate({ id: u.id, patch: p }, { onError: (e) => snack(errMsg(e)) });
  return (
    <Card mode="outlined" style={{ opacity: u.active ? 1 : 0.7 }}>
      <Card.Title title={u.name} subtitle={u.email} left={(p) => <Avatar.Text {...p} label={u.name.split(' ').map((w) => w[0]).slice(0, 2).join('')} />} />
      <Card.Content style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <Menu visible={menu} onDismiss={() => setMenu(false)}
          anchor={<Chip icon="shield-account-outline" onPress={() => !self && setMenu(true)} disabled={self}>{u.role}</Chip>}>
          {ROLES.map((r) => <Menu.Item key={r} title={r} leadingIcon={r === u.role ? 'check' : undefined} onPress={() => { setMenu(false); r !== u.role && run({ role: r }); }} />)}
        </Menu>
        <Chip compact icon="domain">{u.dept}</Chip>
        <View style={{ flex: 1 }} />
        <Text variant="labelMedium">{u.active ? 'Aktif' : 'Nonaktif'}</Text>
        <Switch value={u.active} disabled={self} onValueChange={(active) => run({ active })} />
      </Card.Content>
    </Card>
  );
}

export function Users() {
  const { user, can } = useAuth();
  const dlg = useDialogs();
  const isAdmin = can('Admin');
  const { data, refetch, isRefetching } = useUsers(isAdmin);
  if (!isAdmin) return <Screen><Empty icon="lock-outline" text="Manajemen pengguna hanya tersedia untuk Admin." /></Screen>;
  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      <View style={{ alignItems: 'flex-start' }}><Button mode="contained-tonal" icon="account-plus-outline" onPress={dlg.openUser}>Tambah Pengguna</Button></View>
      <Grid>{(data ?? []).map((u) => <UserCard key={u.id} u={u} self={u.id === user?.id} />)}</Grid>
    </Screen>
  );
}

export function Logs() {
  const { data, refetch, isRefetching } = useLogs();
  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      <Card mode="outlined">
        {data?.length ? data.map((l, i) => (
          <React.Fragment key={l.id}>
            {i > 0 && <Divider />}
            <List.Item title={l.action} description={`${l.detail}\n${l.userName} · ${timeAgo(l.createdAt)}`} descriptionNumberOfLines={4}
              left={(p) => <List.Icon {...p} icon="history" />} />
          </React.Fragment>
        )) : <Empty text="Belum ada aktivitas." />}
      </Card>
    </Screen>
  );
}

const NOTIF_ICON = {
  approval: ['clock-outline', 'primaryContainer', 'onPrimaryContainer'],
  expiry: ['alert-circle-outline', 'errorContainer', 'onErrorContainer'],
  warning: ['alert-outline', 'secondaryContainer', 'onSecondaryContainer'],
  info: ['check-circle-outline', 'tertiaryContainer', 'onTertiaryContainer'],
} as const;

export function Notifications() {
  const t = useTheme();
  const { data, refetch, isRefetching } = useNotifications();
  const read = useReadNotif();
  const readAll = useReadAll();
  const unread = data?.filter((n) => !n.read).length ?? 0;
  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      <View style={{ alignItems: 'flex-start' }}>
        <Button mode="text" icon="check-all" disabled={!unread} loading={readAll.isPending} onPress={() => readAll.mutate(undefined)}>Tandai semua dibaca ({unread})</Button>
      </View>
      <Card mode="outlined">
        {data?.length ? data.map((n, i) => {
          const [icon, bg, fg] = NOTIF_ICON[n.type] ?? NOTIF_ICON.info;
          return (
            <React.Fragment key={n.id}>
              {i > 0 && <Divider />}
              <List.Item title={n.title} titleNumberOfLines={2} description={`${n.description}\n${timeAgo(n.createdAt)}`} descriptionNumberOfLines={3}
                style={{ opacity: n.read ? 0.6 : 1 }} onPress={() => !n.read && read.mutate(n.id)}
                left={() => <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.colors[bg], alignItems: 'center', justifyContent: 'center', marginLeft: 8 }}>
                  <Icon source={icon} size={22} color={t.colors[fg]} /></View>}
                right={() => !n.read ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.colors.primary, alignSelf: 'center' }} /> : null} />
            </React.Fragment>
          );
        }) : <Empty icon="bell-outline" text="Belum ada pemberitahuan." />}
      </Card>
    </Screen>
  );
}
