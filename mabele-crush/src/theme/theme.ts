export const THEME = {
  colors: {
    // Golden-hour savannah fallback & sky/earth tones
    savannahSkyTop: '#F3D299',
    savannahHorizon: '#E4AE6A',
    savannahGround: '#B87B3E',
    savannahOverlay: 'rgba(243, 210, 153, 0.25)',

    // Woven reed / grass mat frame
    matBase: '#C4A47C',
    matWeaveDark: '#6B4C35',
    matBorder: '#523825',
    matInnerShadow: 'rgba(62, 40, 23, 0.35)',

    // Frosted translucent grid cells
    cellFill: 'rgba(255, 255, 255, 0.38)',
    cellFillActive: 'rgba(255, 248, 225, 0.62)',
    cellBorder: 'rgba(255, 255, 255, 0.68)',
    cellShadow: 'rgba(82, 56, 37, 0.22)',

    // Earthy wood & terracotta clay HUD badges
    woodPlankBg: '#8B5A2B',
    woodPlankHighlight: '#A9713B',
    woodPlankBorder: '#4A2E14',
    barkBorder: '#3B2313',
    woodInnerHighlight: '#D59A57',
    clayPotBg: '#A64B2A',
    clayPotRim: '#C8643B',
    clayPotBorder: '#5E2612',

    // Typography & accents
    textGold: '#FFE39F',
    textCream: '#FFF8EB',
    textDark: '#3B2313',
    accentGreen: '#5CA632',
    accentProtea: '#E86F8E',
    accentSalt: '#F4F7FA',
  },

  spacing: {
    boardPadding: 10,
    cellGap: 4,
    hudPaddingH: 14,
    hudPaddingV: 8,
  },

  radii: {
    matFrame: 18,
    cell: 10,
    woodPlank: 12,
    clayPot: 20,
  },

  shadows: {
    card: {
      shadowColor: '#2E1A0C',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.28,
      shadowRadius: 6,
      elevation: 5,
    },
    carved: {
      shadowColor: '#2E1A0C',
      shadowOffset: { width: 0, height: 7 },
      shadowOpacity: 0.4,
      shadowRadius: 8,
      elevation: 8,
    },
    subtle: {
      shadowColor: '#3E2817',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.18,
      shadowRadius: 3,
      elevation: 2,
    },
  },
} as const;

export type AppTheme = typeof THEME;