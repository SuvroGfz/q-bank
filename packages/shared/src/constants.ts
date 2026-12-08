import type { Difficulty, Theme } from './types';

export const ADMIN_EMAILS: readonly string[] = [
  'gazisn870@gmail.com',
  'gfzs.mac.870.1@gmail.com',
  'gfzs.s23u.1@gmail.com',
];

export const GOOGLE_WEB_CLIENT_ID =
  '657973841313-ae68i5ev1msl7kh9dlhg3r9mu37cav5p.apps.googleusercontent.com';

export function isAdminEmail(email?: string | null): boolean {
  return !!email && ADMIN_EMAILS.includes(email);
}

export const DIFFICULTY_META: Record<
  Difficulty,
  {
    label: string;
    lightBg: string;
    lightText: string;
    lightBorder: string;
    darkBg: string;
    darkText: string;
    darkBorder: string;
  }
> = {
  easy: {
    label: 'Easy',
    lightBg: 'rgba(16, 185, 129, 0.12)',
    lightText: '#059669',
    lightBorder: 'rgba(16, 185, 129, 0.30)',
    darkBg: 'rgba(16, 185, 129, 0.16)',
    darkText: '#34D399',
    darkBorder: 'rgba(16, 185, 129, 0.35)',
  },
  medium: {
    label: 'Medium',
    lightBg: 'rgba(245, 158, 11, 0.12)',
    lightText: '#D97706',
    lightBorder: 'rgba(245, 158, 11, 0.30)',
    darkBg: 'rgba(245, 158, 11, 0.16)',
    darkText: '#FBBF24',
    darkBorder: 'rgba(245, 158, 11, 0.35)',
  },
  hard: {
    label: 'Hard',
    lightBg: 'rgba(244, 63, 94, 0.12)',
    lightText: '#E11D48',
    lightBorder: 'rgba(244, 63, 94, 0.30)',
    darkBg: 'rgba(244, 63, 94, 0.16)',
    darkText: '#FB7185',
    darkBorder: 'rgba(244, 63, 94, 0.35)',
  },
};

export interface ThemePalette {
  background: string;
  foreground: string;
  card: string;
  cardForeground: string;
  primary: string;
  primaryForeground: string;
  secondary: string;
  secondaryForeground: string;
  muted: string;
  mutedForeground: string;
  accent: string;
  accentForeground: string;
  destructive: string;
  success: string;
  border: string;
}

export const THEME_PALETTES: Record<Theme, ThemePalette> = {
  light: {
    background: '#F8FAFC',
    foreground: '#0F172A',
    card: '#FFFFFF',
    cardForeground: '#0F172A',
    primary: '#0D9488',
    primaryForeground: '#FFFFFF',
    secondary: '#F59E0B',
    secondaryForeground: '#0F172A',
    muted: '#F1F5F9',
    mutedForeground: '#64748B',
    accent: '#CCFBF1',
    accentForeground: '#0F766E',
    destructive: '#EF4444',
    success: '#10B981',
    border: '#E2E8F0',
  },
  dark: {
    background: '#0F172A',
    foreground: '#F8FAFC',
    card: '#1E293B',
    cardForeground: '#F8FAFC',
    primary: '#0D9488',
    primaryForeground: '#FFFFFF',
    secondary: '#F59E0B',
    secondaryForeground: '#0F172A',
    muted: '#334155',
    mutedForeground: '#94A3B8',
    accent: '#134E4A',
    accentForeground: '#99F6E4',
    destructive: '#EF4444',
    success: '#10B981',
    border: '#334155',
  },
};
