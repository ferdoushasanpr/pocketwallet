import { Platform } from 'react-native';

export interface ThemePalette {
  mode: 'light' | 'dark';
  primary: string;
  primaryDark: string;
  primarySoft: string;
  primaryText: string;
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceMuted: string;
  border: string;
  borderSubtle: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  income: string;
  incomeSoft: string;
  expense: string;
  expenseSoft: string;
  warning: string;
  warningSoft: string;
  info: string;
  infoSoft: string;
  tabBarBg: string;
  tabBarBorder: string;
  tabActive: string;
  tabInactive: string;
  shadowColor: string;
  overlay: string;
}

export const LightPalette: ThemePalette = {
  mode: 'light',
  primary: '#65A30D', // Sophisticated Lime 600
  primaryDark: '#4D7C0F', // Lime 700
  primarySoft: '#ECFCCB', // Lime 100
  primaryText: '#FFFFFF',
  background: '#F6F8F3', // Soft warm off-white
  surface: '#FFFFFF', // Crisp card white
  surfaceElevated: '#FFFFFF',
  surfaceMuted: '#EDF1E7',
  border: '#DCE3D3',
  borderSubtle: '#EBF0E4',
  text: '#1A2016', // Deep charcoal
  textSecondary: '#5A6454', // Muted slate-gray
  textMuted: '#889282',
  income: '#15803D', // Emerald/Green 700
  incomeSoft: '#DCFCE7',
  expense: '#E11D48', // Crisp Rose/Coral Red
  expenseSoft: '#FFE4E6',
  warning: '#D97706', // Amber 600
  warningSoft: '#FEF3C7',
  info: '#0284C7',
  infoSoft: '#E0F2FE',
  tabBarBg: '#FFFFFF',
  tabBarBorder: '#E5EADF',
  tabActive: '#4D7C0F',
  tabInactive: '#7E8878',
  shadowColor: '#1A2016',
  overlay: 'rgba(17, 24, 16, 0.45)',
};

export const DarkPalette: ThemePalette = {
  mode: 'dark',
  primary: '#84CC16', // Refined Lime 500
  primaryDark: '#A3E635', // Lime 400
  primarySoft: '#223311', // Deep olive-lime tint
  primaryText: '#0D1308',
  background: '#0D100C', // Deep charcoal near-black
  surface: '#161B15', // Dark slate card
  surfaceElevated: '#1E241C',
  surfaceMuted: '#222920',
  border: '#2B3429',
  borderSubtle: '#20271E',
  text: '#F3F6F0',
  textSecondary: '#A8B3A2',
  textMuted: '#737E6E',
  income: '#4ADE80', // Crisp Green
  incomeSoft: '#122B1B',
  expense: '#FB7185', // Soft Coral Red
  expenseSoft: '#35151E',
  warning: '#FBBF24',
  warningSoft: '#32250D',
  info: '#38BDF8',
  infoSoft: '#0F293A',
  tabBarBg: '#131712',
  tabBarBorder: '#242B22',
  tabActive: '#A3E635',
  tabInactive: '#7A8574',
  shadowColor: '#000000',
  overlay: 'rgba(0, 0, 0, 0.72)',
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const Radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  pill: 999,
} as const;

export const Typography = {
  hero: { fontSize: 32, lineHeight: 38, fontWeight: '700' as const, letterSpacing: -0.5 },
  h1: { fontSize: 24, lineHeight: 30, fontWeight: '700' as const, letterSpacing: -0.3 },
  h2: { fontSize: 20, lineHeight: 26, fontWeight: '700' as const, letterSpacing: -0.2 },
  h3: { fontSize: 17, lineHeight: 22, fontWeight: '600' as const },
  body: { fontSize: 15, lineHeight: 21, fontWeight: '400' as const },
  bodyMedium: { fontSize: 15, lineHeight: 21, fontWeight: '500' as const },
  bodyBold: { fontSize: 15, lineHeight: 21, fontWeight: '600' as const },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '500' as const },
  micro: { fontSize: 11, lineHeight: 15, fontWeight: '600' as const },
  mono: {
    fontFamily: Platform.select({ ios: 'ui-monospace', android: 'monospace', default: 'monospace' }),
  },
} as const;

export function getCardShadow(palette: ThemePalette) {
  if (palette.mode === 'dark') {
    return {
      borderWidth: 1,
      borderColor: palette.border,
    };
  }
  return {
    borderWidth: 1,
    borderColor: palette.borderSubtle,
    shadowColor: palette.shadowColor,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  };
}
