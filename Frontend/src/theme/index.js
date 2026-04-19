import { createTheme, alpha } from '@mui/material/styles';

const DARK_NAVY = '#0D1B2A';
const MID_NAVY  = '#1A2E42';
const CARD_BG   = '#162236';
const GREEN     = '#1B6B3A';
const GREEN_LIGHT = '#22A34C';
const ACCENT    = '#2ECC71';
const SURFACE   = '#1E3048';
const BORDER    = 'rgba(255,255,255,0.08)';

export const theme = createTheme({
  palette: {
    mode: 'dark',
    primary:   { main: GREEN_LIGHT, light: ACCENT, dark: GREEN, contrastText: '#fff' },
    secondary: { main: '#CBD5E0', contrastText: DARK_NAVY },
    background: { default: DARK_NAVY, paper: CARD_BG },
    success:   { main: ACCENT, light: '#6EE7A0', dark: '#14793A' },
    warning:   { main: '#F59E0B', light: '#FDE68A' },
    error:     { main: '#EF4444', light: '#FCA5A5' },
    info:      { main: '#38BDF8' },
    text: {
      primary:   '#F0F4F8',
      secondary: '#94A3B8',
      disabled:  '#4A6080',
    },
    divider: BORDER,
  },

  typography: {
    fontFamily: '"DM Sans", sans-serif',
    h1: { fontFamily: '"Syne", sans-serif', fontWeight: 800, letterSpacing: '-0.03em' },
    h2: { fontFamily: '"Syne", sans-serif', fontWeight: 700, letterSpacing: '-0.025em' },
    h3: { fontFamily: '"Syne", sans-serif', fontWeight: 700, letterSpacing: '-0.02em' },
    h4: { fontFamily: '"Syne", sans-serif', fontWeight: 700, letterSpacing: '-0.015em' },
    h5: { fontFamily: '"Syne", sans-serif', fontWeight: 600 },
    h6: { fontFamily: '"Syne", sans-serif', fontWeight: 600 },
    subtitle1: { fontWeight: 500, letterSpacing: '0.08em', textTransform: 'uppercase', fontSize: '0.72rem' },
    subtitle2: { fontWeight: 600, fontSize: '0.8rem' },
    body1: { fontSize: '0.9rem', lineHeight: 1.6 },
    body2: { fontSize: '0.8rem', lineHeight: 1.5, color: '#94A3B8' },
    button: { fontFamily: '"Syne", sans-serif', fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase', fontSize: '0.75rem' },
    caption: { fontSize: '0.7rem', letterSpacing: '0.06em', textTransform: 'uppercase', color: '#64748B' },
    overline: { fontSize: '0.65rem', letterSpacing: '0.12em', fontWeight: 600 },
  },

  shape: { borderRadius: 6 },

  components: {
    MuiCssBaseline: {
      styleOverrides: {
        '*': { scrollbarWidth: 'thin', scrollbarColor: `${SURFACE} transparent` },
        '*::-webkit-scrollbar': { width: 5 },
        '*::-webkit-scrollbar-thumb': { backgroundColor: SURFACE, borderRadius: 3 },
        body: { backgroundColor: DARK_NAVY },
      },
    },

    MuiAppBar: {
      styleOverrides: {
        root: {
          backgroundColor: alpha(DARK_NAVY, 0.95),
          backdropFilter: 'blur(12px)',
          borderBottom: `1px solid ${BORDER}`,
          boxShadow: 'none',
        },
      },
    },

    MuiDrawer: {
      styleOverrides: {
        paper: {
          backgroundColor: MID_NAVY,
          borderRight: `1px solid ${BORDER}`,
        },
      },
    },

    MuiCard: {
      styleOverrides: {
        root: {
          backgroundColor: CARD_BG,
          backgroundImage: 'none',
          border: `1px solid ${BORDER}`,
          boxShadow: '0 4px 24px rgba(0,0,0,0.25)',
          borderRadius: 8,
        },
      },
    },

    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          backgroundColor: CARD_BG,
          border: `1px solid ${BORDER}`,
        },
      },
    },

    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 4,
          padding: '8px 20px',
          boxShadow: 'none',
          '&:hover': { boxShadow: 'none' },
        },
        containedPrimary: {
          background: `linear-gradient(135deg, ${GREEN_LIGHT} 0%, ${GREEN} 100%)`,
          '&:hover': { background: `linear-gradient(135deg, ${ACCENT} 0%, ${GREEN_LIGHT} 100%)` },
        },
        outlined: {
          borderColor: BORDER,
          color: '#CBD5E0',
          '&:hover': { borderColor: GREEN_LIGHT, color: GREEN_LIGHT, backgroundColor: alpha(GREEN_LIGHT, 0.06) },
        },
      },
    },

    MuiTableContainer: {
      styleOverrides: { root: { backgroundColor: 'transparent' } },
    },

    MuiTableHead: {
      styleOverrides: {
        root: {
          '& .MuiTableCell-root': {
            backgroundColor: SURFACE,
            color: '#64748B',
            fontSize: '0.68rem',
            fontWeight: 600,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            borderBottom: `1px solid ${BORDER}`,
            padding: '10px 16px',
          },
        },
      },
    },

    MuiTableCell: {
      styleOverrides: {
        root: {
          borderBottom: `1px solid ${BORDER}`,
          color: '#CBD5E0',
          fontSize: '0.83rem',
          padding: '12px 16px',
        },
      },
    },

    MuiTableRow: {
      styleOverrides: {
        root: {
          '&:hover': { backgroundColor: alpha(GREEN_LIGHT, 0.04) },
          transition: 'background-color 0.15s ease',
        },
      },
    },

    MuiChip: {
      styleOverrides: {
        root: { fontFamily: '"Syne", sans-serif', fontWeight: 600, fontSize: '0.65rem', letterSpacing: '0.08em', height: 22, borderRadius: 3 },
      },
    },

    MuiTextField: {
      defaultProps: { variant: 'outlined', size: 'small' },
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            backgroundColor: alpha(SURFACE, 0.6),
            fontSize: '0.85rem',
            '& fieldset': { borderColor: BORDER },
            '&:hover fieldset': { borderColor: alpha(GREEN_LIGHT, 0.4) },
            '&.Mui-focused fieldset': { borderColor: GREEN_LIGHT },
          },
          '& .MuiInputLabel-root': { fontSize: '0.83rem', color: '#64748B' },
        },
      },
    },

    MuiSelect: {
      styleOverrides: {
        root: {
          fontSize: '0.85rem',
          '& .MuiOutlinedInput-notchedOutline': { borderColor: BORDER },
        },
      },
    },

    MuiDialog: {
      styleOverrides: {
        paper: {
          backgroundColor: MID_NAVY,
          border: `1px solid ${BORDER}`,
          borderRadius: 10,
          backgroundImage: 'none',
        },
      },
    },

    MuiDialogTitle: {
      styleOverrides: {
        root: { fontFamily: '"Syne", sans-serif', fontWeight: 700, fontSize: '1.1rem', padding: '20px 24px 12px' },
      },
    },

    MuiListItemButton: {
      styleOverrides: {
        root: {
          borderRadius: 6,
          margin: '1px 8px',
          padding: '8px 12px',
          '&.Mui-selected': {
            backgroundColor: alpha(GREEN_LIGHT, 0.15),
            color: GREEN_LIGHT,
            '&:hover': { backgroundColor: alpha(GREEN_LIGHT, 0.2) },
            '& .MuiListItemIcon-root': { color: GREEN_LIGHT },
          },
          '&:hover': { backgroundColor: alpha('#fff', 0.04) },
        },
      },
    },

    MuiListItemIcon: {
      styleOverrides: { root: { minWidth: 36, color: '#64748B' } },
    },

    MuiLinearProgress: {
      styleOverrides: {
        root: { borderRadius: 4, backgroundColor: alpha(GREEN_LIGHT, 0.12) },
        bar: { borderRadius: 4, background: `linear-gradient(90deg, ${GREEN} 0%, ${ACCENT} 100%)` },
      },
    },

    MuiDivider: {
      styleOverrides: { root: { borderColor: BORDER } },
    },

    MuiIconButton: {
      styleOverrides: {
        root: {
          color: '#64748B',
          '&:hover': { color: '#CBD5E0', backgroundColor: alpha('#fff', 0.06) },
        },
      },
    },

    MuiTooltip: {
      styleOverrides: {
        tooltip: { backgroundColor: SURFACE, border: `1px solid ${BORDER}`, fontSize: '0.72rem', borderRadius: 4 },
      },
    },

    MuiAlert: {
      styleOverrides: {
        root: { borderRadius: 6, fontSize: '0.83rem' },
      },
    },

    MuiSnackbar: {
      defaultProps: { anchorOrigin: { vertical: 'bottom', horizontal: 'right' } },
    },
  },

  // Custom design tokens available via theme object
  custom: {
    darkNavy: DARK_NAVY,
    midNavy: MID_NAVY,
    cardBg: CARD_BG,
    surface: SURFACE,
    border: BORDER,
    green: GREEN,
    greenLight: GREEN_LIGHT,
    accent: ACCENT,
  },
});