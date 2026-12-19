import { MD3LightTheme, MD3DarkTheme, configureFonts, type MD3Theme } from 'react-native-paper';

// Skema warna Material 3 dari warna brand DocuFlow: seed emas #D4A72C + netral zinc.
const light = {
  primary: '#6C5700', onPrimary: '#FFFFFF', primaryContainer: '#F8E08E', onPrimaryContainer: '#221B00',
  secondary: '#665E40', onSecondary: '#FFFFFF', secondaryContainer: '#EEE2BC', onSecondaryContainer: '#211B04',
  tertiary: '#43664E', onTertiary: '#FFFFFF', tertiaryContainer: '#C5ECCE', onTertiaryContainer: '#002111',
  error: '#BA1A1A', onError: '#FFFFFF', errorContainer: '#FFDAD6', onErrorContainer: '#410002',
  background: '#FFF8EF', onBackground: '#1E1B13', surface: '#FFF8EF', onSurface: '#1E1B13',
  surfaceVariant: '#EAE2CF', onSurfaceVariant: '#4B4739', outline: '#7C7767', outlineVariant: '#CDC6B4',
  inverseSurface: '#343027', inverseOnSurface: '#F8F0E2', inversePrimary: '#DBC66E',
  surfaceDisabled: 'rgba(30,27,19,0.12)', onSurfaceDisabled: 'rgba(30,27,19,0.38)', backdrop: 'rgba(52,48,39,0.4)',
  elevation: { level0: 'transparent', level1: '#F8F2E6', level2: '#F4EDDE', level3: '#F0E8D7', level4: '#EFE7D4', level5: '#ECE4CF' },
};
const dark = {
  primary: '#DBC66E', onPrimary: '#3A3000', primaryContainer: '#544600', onPrimaryContainer: '#F8E08E',
  secondary: '#D1C6A1', onSecondary: '#363016', secondaryContainer: '#4E472A', onSecondaryContainer: '#EEE2BC',
  tertiary: '#AAD0B3', onTertiary: '#143723', tertiaryContainer: '#2B4E38', onTertiaryContainer: '#C5ECCE',
  error: '#FFB4AB', onError: '#690005', errorContainer: '#93000A', onErrorContainer: '#FFDAD6',
  background: '#151309', onBackground: '#E9E2D0', surface: '#151309', onSurface: '#E9E2D0',
  surfaceVariant: '#4B4739', onSurfaceVariant: '#CDC6B4', outline: '#969080', outlineVariant: '#4B4739',
  inverseSurface: '#E9E2D0', inverseOnSurface: '#323023', inversePrimary: '#6C5700',
  surfaceDisabled: 'rgba(233,226,208,0.12)', onSurfaceDisabled: 'rgba(233,226,208,0.38)', backdrop: 'rgba(0,0,0,0.5)',
  elevation: { level0: 'transparent', level1: '#1F1D11', level2: '#252316', level3: '#2B291B', level4: '#2D2B1D', level5: '#323020' },
};

const fonts = configureFonts({ config: { fontFamily: 'Inter, system-ui, -apple-system, Roboto, sans-serif' } });
export const lightTheme: MD3Theme = { ...MD3LightTheme, fonts, roundness: 3, colors: { ...MD3LightTheme.colors, ...light } };
export const darkTheme: MD3Theme = { ...MD3DarkTheme, fonts, roundness: 3, colors: { ...MD3DarkTheme.colors, ...dark } };

export const statusColors = (t: MD3Theme, status: string) => {
  const c = t.colors;
  const map: Record<string, [string, string]> = {
    Active: [c.tertiaryContainer, c.onTertiaryContainer],
    Pending: [c.primaryContainer, c.onPrimaryContainer],
    Rejected: [c.errorContainer, c.onErrorContainer],
    Obsolete: [c.surfaceVariant, c.onSurfaceVariant],
  };
  return map[status] ?? map.Obsolete;
};
export const statusLabel = (s: string) => (s === 'Pending' ? 'Menunggu Approval' : s === 'Rejected' ? 'Perlu Revisi' : s);
