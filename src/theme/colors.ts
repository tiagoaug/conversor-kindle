export const colors = {
  background: '#F3F3F4',
  surface: '#FFFFFF',
  surfaceAlt: '#EAEAEC',
  surfaceSelected: '#E4E4E7',
  border: '#DCDCE0',
  ink: '#1C1C1F',
  inkSoft: '#5B5B63',
  muted: '#8E8E96',
  primary: '#1C1C1F',
  accent: '#4B4B52',
  accentSoft: '#E4E4E7',
  success: '#2E7D4F',
  successSoft: '#DCEFE2',
  danger: '#B3432B',
  dangerSoft: '#F6DED7',
  overlay: 'rgba(28, 28, 31, 0.55)',
  kindlePaper: '#EFEEEA',
};

export const radii = {
  sm: 8,
  md: 14,
  lg: 20,
  pill: 999,
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

/** Soft neutral "3D" shadows — subtle elevation, no color tint. */
export const shadows = {
  card: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  button: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 3,
    elevation: 3,
  },
  buttonPressed: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.06,
    shadowRadius: 1,
    elevation: 1,
  },
  fab: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 6,
  },
};

export const typography = {
  title: { fontSize: 24, fontWeight: '700' as const, color: colors.ink },
  heading: { fontSize: 18, fontWeight: '700' as const, color: colors.ink },
  body: { fontSize: 15, fontWeight: '400' as const, color: colors.ink },
  caption: { fontSize: 13, fontWeight: '500' as const, color: colors.inkSoft },
  small: { fontSize: 12, fontWeight: '500' as const, color: colors.muted },
};
