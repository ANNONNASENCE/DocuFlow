import React, { useEffect } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { PaperProvider, useTheme } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';
import { AuthProvider, useAuth } from './src/auth';
import { darkTheme, lightTheme } from './src/theme';
import { SnackProvider } from './src/components/ui';
import { DialogHost } from './src/components/dialogs';
import Shell from './src/components/Shell';
import AuthScreen from './src/screens/Auth';

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 15_000, retry: (n, e: any) => n < 2 && !(e?.status >= 400 && e?.status < 500) } },
});

function Gate() {
  const { user, booting } = useAuth();
  const t = useTheme();
  if (booting) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.background }}><ActivityIndicator /></View>;
  return user ? <DialogHost><Shell /></DialogHost> : <AuthScreen />;
}

export default function App() {
  const dark = useColorScheme() === 'dark';
  const theme = dark ? darkTheme : lightTheme;
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    document.title = 'DocuFlow';
    document.body.style.backgroundColor = theme.colors.background;
  }, [theme]);
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <PaperProvider theme={theme}>
          <SnackProvider>
            <AuthProvider>
              <StatusBar style={dark ? 'light' : 'dark'} />
              <Gate />
            </AuthProvider>
          </SnackProvider>
        </PaperProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
