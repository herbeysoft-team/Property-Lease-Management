import { Box, Typography, Skeleton } from '@mui/material';
import { alpha } from '@mui/material/styles';

export const StatCard = ({ label, value, sub, icon: Icon, color = '#22A34C', loading }) => (
  <Box
    sx={{
      p: 3,
      borderRadius: 2,
      backgroundColor: 'background.paper',
      border: '1px solid',
      borderColor: 'divider',
      position: 'relative',
      overflow: 'hidden',
      '&::before': {
        content: '""',
        position: 'absolute',
        top: 0, left: 0,
        width: '3px', height: '100%',
        backgroundColor: color,
        borderRadius: '2px 0 0 2px',
      },
    }}
  >
    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
      <Box sx={{ flex: 1 }}>
        <Typography variant="subtitle1" color="text.secondary" sx={{ mb: 1 }}>
          {label}
        </Typography>
        {loading ? (
          <Skeleton width={100} height={40} sx={{ bgcolor: 'rgba(255,255,255,0.06)' }} />
        ) : (
          <Typography variant="h4" sx={{ fontWeight: 800, color: 'text.primary', lineHeight: 1 }}>
            {value}
          </Typography>
        )}
        {sub && !loading && (
          <Typography variant="body2" sx={{ mt: 0.5, color: 'text.secondary', fontSize: '0.75rem' }}>
            {sub}
          </Typography>
        )}
      </Box>
      {Icon && (
        <Box
          sx={{
            width: 44, height: 44,
            borderRadius: 2,
            backgroundColor: alpha(color, 0.12),
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Icon sx={{ fontSize: 22, color }} />
        </Box>
      )}
    </Box>
  </Box>
);