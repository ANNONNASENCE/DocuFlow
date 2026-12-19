import React, { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { Button, HelperText, Icon, SegmentedButtons, Surface, Text, TextInput, useTheme } from 'react-native-paper';
import { useAuth } from '../auth';
import { errMsg } from '../components/ui';

export default function AuthScreen() {
  const t = useTheme();
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [f, setF] = useState({ name: '', email: '', password: '', dept: '' });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  const submit = async () => {
    setBusy(true); setErr('');
    try { mode === 'login' ? await login(f.email, f.password) : await register(f); }
    catch (e) { setErr(errMsg(e)); }
    finally { setBusy(false); }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.colors.background }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 16 }} keyboardShouldPersistTaps="handled">
        <Surface elevation={2} style={{ width: '100%', maxWidth: 420, borderRadius: 28, overflow: 'hidden' }}>
          <View style={{ backgroundColor: '#18181B', padding: 24, alignItems: 'center', gap: 6, borderBottomWidth: 3, borderBottomColor: '#D4A72C' }}>
            <Icon source="layers-triple" size={36} color="#D4A72C" />
            <Text variant="headlineSmall" style={{ color: '#FAF7F0', fontWeight: '700' }}>DocuFlow</Text>
            <Text variant="labelMedium" style={{ color: '#D4A72C', fontStyle: 'italic' }}>Smart Document Management & Approval System</Text>
          </View>
          <View style={{ padding: 20, gap: 12 }}>
            <SegmentedButtons value={mode} onValueChange={(v) => { setMode(v as typeof mode); setErr(''); }}
              buttons={[{ value: 'login', label: 'Masuk' }, { value: 'register', label: 'Daftar' }]} />
            {mode === 'register' && <>
              <TextInput mode="outlined" label="Nama Lengkap" value={f.name} onChangeText={set('name')} />
              <TextInput mode="outlined" label="Departemen" value={f.dept} onChangeText={set('dept')} placeholder="QA / HRD / IT" />
            </>}
            <TextInput mode="outlined" label="Email Perusahaan" value={f.email} onChangeText={set('email')} autoCapitalize="none" keyboardType="email-address" />
            <TextInput mode="outlined" label="Password" value={f.password} onChangeText={set('password')} secureTextEntry={!show}
              onSubmitEditing={submit} right={<TextInput.Icon icon={show ? 'eye-off' : 'eye'} onPress={() => setShow(!show)} />} />
            {mode === 'register' && <HelperText type="info" visible>Minimal 8 karakter. Peran awal: Viewer — administrator dapat menaikkannya.</HelperText>}
            <HelperText type="error" visible={!!err}>{err}</HelperText>
            <Button mode="contained" onPress={submit} loading={busy} disabled={busy} contentStyle={{ paddingVertical: 4 }}>
              {mode === 'login' ? 'Masuk ke DocuFlow' : 'Buat Akun'}
            </Button>
          </View>
        </Surface>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
