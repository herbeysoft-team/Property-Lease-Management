import { Box, Typography, Button, Breadcrumbs, Link } from '@mui/material';
import { Add as AddIcon } from '@mui/icons-material';
import { Link as RouterLink } from 'react-router-dom';

export const PageHeader = ({ title, subtitle, breadcrumbs = [], action, actionLabel, actionIcon: ActionIcon = AddIcon }) => (
  <Box sx={{ mb: 3 }}>
    {breadcrumbs.length > 0 && (
      <Breadcrumbs
        sx={{ mb: 1, '& .MuiBreadcrumbs-separator': { color: 'text.disabled' } }}
      >
        {breadcrumbs.map((b, i) =>
          b.href ? (
            <Link
              key={i}
              component={RouterLink}
              to={b.href}
              underline="hover"
              sx={{ fontSize: '0.72rem', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'text.secondary' }}
            >
              {b.label}
            </Link>
          ) : (
            <Typography
              key={i}
              sx={{ fontSize: '0.72rem', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'primary.main' }}
            >
              {b.label}
            </Typography>
          )
        )}
      </Breadcrumbs>
    )}
    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2 }}>
      <Box>
        <Typography variant="h4" sx={{ mb: subtitle ? 0.5 : 0 }}>
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="body2" color="text.secondary">{subtitle}</Typography>
        )}
      </Box>
      {action && (
        <Button
          variant="contained"
          startIcon={<ActionIcon sx={{ fontSize: '16px !important' }} />}
          onClick={action}
          sx={{ flexShrink: 0, mt: 0.5 }}
        >
          {actionLabel}
        </Button>
      )}
    </Box>
  </Box>
);