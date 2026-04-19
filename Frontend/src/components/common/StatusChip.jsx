import { Box } from '@mui/material';
import { getStatusStyle } from '../../utils';

export const StatusChip = ({ status, size = 'sm' }) => {
  const cfg = getStatusStyle(status);
  const pad = size === 'sm' ? '2px 8px' : '4px 12px';
  const fs  = size === 'sm' ? '0.62rem' : '0.7rem';
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: pad,
        borderRadius: '3px',
        fontSize: fs,
        fontWeight: 700,
        fontFamily: '"Syne", sans-serif',
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
        color: cfg.color,
        backgroundColor: cfg.bg,
        border: `1px solid ${cfg.color}28`,
        whiteSpace: 'nowrap',
      }}
    >
      {cfg.label}
    </Box>
  );
};