import React from 'react';
import { View } from 'react-native';
import { Button, Card, Chip, Text } from 'react-native-paper';
import type { Doc } from '../api/types';
import { useAuth } from '../auth';
import { useDialogs } from './dialogs';
import { StatusChip } from './ui';

export function DocCard({ d, compact }: { d: Doc; compact?: boolean }) {
  const { can } = useAuth();
  const dlg = useDialogs();
  return (
    <Card mode="outlined" onPress={() => dlg.openDetail(d.id)}>
      <Card.Content style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <Text variant="titleSmall">{d.number} <Text variant="labelMedium" style={{ fontFamily: 'monospace' }}>{d.version}</Text></Text>
          <StatusChip status={d.status} />
        </View>
        <Text variant="bodyMedium">{d.title}</Text>
        {compact && <Text variant="bodySmall" numberOfLines={1} style={{ opacity: 0.7 }}>{d.note}</Text>}
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
          <Chip compact icon="tag-outline">{d.category}</Chip>
          <Chip compact icon="domain">{d.dept}</Chip>
        </View>
      </Card.Content>
      <Card.Actions>
        <Button onPress={() => dlg.openDetail(d.id)}>Detail</Button>
        {can('Admin', 'Editor') && (d.status === 'Active' || d.status === 'Rejected') && (
          <Button onPress={() => dlg.openRevision(d)}>Revisi</Button>
        )}
      </Card.Actions>
    </Card>
  );
}
