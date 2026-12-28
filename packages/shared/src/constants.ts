import type { Difficulty, Theme } from './types';

export const ADMIN_EMAILS: readonly string[] = [
  'gazisn870@gmail.com',
  'gfzs.mac.870.1@gmail.com',
  'gfzs.s23u.1@gmail.com',
];

export const GOOGLE_WEB_CLIENT_ID =
  '657973841313-ae68i5ev1msl7kh9dlhg3r9mu37cav5p.apps.googleusercontent.com';

export const QBANK_DEFAULT_WEB_URL = 'https://qbank-neon.vercel.app';

export function isAdminEmail(email?: string | null): boolean {
  return !!email && ADMIN_EMAILS.includes(email);
}

/**
 * QBank brand SVG logo paths (24x24 viewBox) from the official Brand Kit:
 * - qPath: solid round Q with open book cut out (fillRule="evenodd")
 * - dotPath: amber tail dot (#F59E0B)
 */
export const QBANK_LOGO_PATHS = {
  qPath:
    'M21.724 15.962A10.5 10.5 0 1 0 15.962 21.724A4.15 4.15 0 0 1 21.724 15.962ZM11.35 8.6C10 7.45 8.2 6.95 6 7.05V14.65C8.2 14.55 10 15.05 11.35 16.2ZM12.65 8.6C14 7.45 15.8 6.95 18 7.05V14.65C15.8 14.55 14 15.05 12.65 16.2Z',
  dotPath: 'M16.5 19.4A2.9 2.9 0 1 1 22.3 19.4A2.9 2.9 0 1 1 16.5 19.4Z',
} as const;

export const BRAND_COLORS = {
  teal: '#0D9488',
  amber: '#F59E0B',
  gradientStops: ['#0D9488', '#199482', '#379672', '#659858', '#A19A38', '#D09C1F'],
} as const;

export const EXCALIDRAW_PALETTE = {
  primaryVector: '#0D9488',
  secondaryVector: '#C2690A',
  resultant: '#2563EB',
  angleArc: '#E11D48',
  constructionLine: '#7C8798',
  axesAndLabels: '#64748B',
} as const;

export const SUBJECT_COLORS: Record<string, { light: string; dark: string }> = {
  'higher-math': { light: '#4338CA', dark: '#A5B4FC' },
  mathematics: { light: '#4338CA', dark: '#A5B4FC' },
  physics: { light: '#0369A1', dark: '#7DD3FC' },
  chemistry: { light: '#A21CAF', dark: '#F0ABFC' },
  biology: { light: '#4D7C0F', dark: '#BEF264' },
  ict: { light: '#475569', dark: '#CBD5E1' },
  bangla: { light: '#9A3412', dark: '#FDBA74' },
  english: { light: '#9A3412', dark: '#FDBA74' },
};

export function getSubjectColor(slug: string, isDark: boolean): string {
  const key = slug.toLowerCase();
  const entry =
    SUBJECT_COLORS[key] ||
    Object.entries(SUBJECT_COLORS).find(([k]) => key.includes(k))?.[1];
  if (entry) return isDark ? entry.dark : entry.light;
  return isDark ? '#2DD4BF' : '#0D9488';
}

export const DIFFICULTY_META: Record<
  Difficulty,
  {
    label: string;
    fill: string;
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
    fill: '#10B981',
    lightBg: '#ECFDF5',
    lightText: '#047857',
    lightBorder: 'rgba(16, 185, 129, 0.30)',
    darkBg: '#064E3B',
    darkText: '#34D399',
    darkBorder: 'rgba(52, 211, 153, 0.35)',
  },
  medium: {
    label: 'Medium',
    fill: '#F59E0B',
    lightBg: '#FFFBEB',
    lightText: '#B45309',
    lightBorder: 'rgba(245, 158, 11, 0.30)',
    darkBg: '#422006',
    darkText: '#FBBF24',
    darkBorder: 'rgba(251, 191, 36, 0.35)',
  },
  hard: {
    label: 'Hard',
    fill: '#F43F5E',
    lightBg: '#FFF1F2',
    lightText: '#BE123C',
    lightBorder: 'rgba(244, 63, 94, 0.30)',
    darkBg: '#4C0519',
    darkText: '#FB7185',
    darkBorder: 'rgba(251, 113, 133, 0.35)',
  },
};

export interface ThemePalette {
  background: string;
  foreground: string;
  card: string;
  cardForeground: string;
  primary: string;
  primaryForeground: string;
  action: string;
  actionForeground: string;
  secondary: string;
  secondaryForeground: string;
  muted: string;
  mutedForeground: string;
  accent: string;
  accentForeground: string;
  destructive: string;
  destructiveText: string;
  destructiveTint: string;
  success: string;
  successText: string;
  successTint: string;
  warning: string;
  warningText: string;
  warningTint: string;
  formula: string;
  formulaText: string;
  formulaTint: string;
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
    action: '#0F766E',
    actionForeground: '#FFFFFF',
    secondary: '#F59E0B',
    secondaryForeground: '#0F172A',
    muted: '#F1F5F9',
    mutedForeground: '#64748B',
    accent: '#CCFBF1',
    accentForeground: '#0F766E',
    destructive: '#F43F5E',
    destructiveText: '#BE123C',
    destructiveTint: '#FFF1F2',
    success: '#10B981',
    successText: '#047857',
    successTint: '#ECFDF5',
    warning: '#F59E0B',
    warningText: '#B45309',
    warningTint: '#FFFBEB',
    formula: '#3B82F6',
    formulaText: '#1D4ED8',
    formulaTint: '#EFF6FF',
    border: '#E2E8F0',
  },
  dark: {
    background: '#0F172A',
    foreground: '#F8FAFC',
    card: '#1E293B',
    cardForeground: '#F8FAFC',
    primary: '#0D9488',
    primaryForeground: '#FFFFFF',
    action: '#2DD4BF',
    actionForeground: '#0F172A',
    secondary: '#F59E0B',
    secondaryForeground: '#0F172A',
    muted: '#334155',
    mutedForeground: '#94A3B8',
    accent: '#134E4A',
    accentForeground: '#99F6E4',
    destructive: '#F43F5E',
    destructiveText: '#FB7185',
    destructiveTint: '#4C0519',
    success: '#10B981',
    successText: '#34D399',
    successTint: '#064E3B',
    warning: '#F59E0B',
    warningText: '#FBBF24',
    warningTint: '#422006',
    formula: '#3B82F6',
    formulaText: '#60A5FA',
    formulaTint: '#172554',
    border: '#334155',
  },
};
