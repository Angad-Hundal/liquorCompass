export type ThemeMode = 'light' | 'dark';

export const TOKENS = {
  light: {
    bg: '#E3C98C',
    bgHighlight: '#F6E7BF',
    panel: '#F6E7BF',
    dial: '#E8CF98',
    ink: '#3B2414',
    inkMuted: '#5C4330',
    red: '#9E1B14',
    teal: '#1F5C63',
    gold: '#B8860B',
    sea: '#9FC3BE',
    btnPrimaryBg: '#3B2414',
    btnPrimaryText: '#F6E7BF',
    scrim: 'rgba(59,36,20,0.55)',
  },
  dark: {
    bg: '#1A130C',
    bgHighlight: '#2A2016',
    panel: '#33271B',
    dial: '#3D2E1F',
    ink: '#F2E2BC',
    inkMuted: '#CDBA92',
    red: '#E5766B',
    teal: '#6FC1C8',
    gold: '#D9A441',
    sea: '#2E5A5E',
    btnPrimaryBg: '#F2E2BC',
    btnPrimaryText: '#1A130C',
    scrim: 'rgba(0,0,0,0.6)',
  },
} as const;

export const SPACE = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const RADII = { button: 6, card: 8, badge: 20 } as const;
