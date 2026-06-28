import '@/global.css';

import { Platform } from 'react-native';

const appPalette = {
  primary: '#D94F45',
  primaryPressed: '#BE4038',
  secondary: '#F7C873',
  secondaryPressed: '#E6B65F',
  background: '#FAF7F2',
  card: '#FFFFFF',
  textPrimary: '#1F2937',
  textSecondary: '#6B7280',
  success: '#4CAF50',
  warning: '#F59E0B',
  danger: '#EF4444',
  border: '#E5E7EB',
  softRed: '#FDECEA',
  softYellow: '#FFF4D6',
  softGreen: '#EAF7EA',
  softBlue: '#EAF3FF',
  disabled: '#D1D5DB',
  disabledText: '#9CA3AF',

  // Compatibility aliases used by the existing Expo starter components.
  text: '#1F2937',
  backgroundElement: '#FFFFFF',
  backgroundSelected: '#FDECEA',
} as const;

/**
 * Phase 1 intentionally uses the same calm, accessible palette for both color
 * schemes. A dedicated dark palette can be introduced when dark mode is
 * designed and tested as a complete experience.
 */
export const Colors = {
  light: appPalette,
  dark: appPalette,
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;
export type AppColor = keyof typeof appPalette;

export const FontSize = {
  xs: 12,
  sm: 13,
  md: 15,
  lg: 18,
  xl: 24,
  xxl: 30,
} as const;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,

  // Compatibility aliases used by the current starter screens.
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
