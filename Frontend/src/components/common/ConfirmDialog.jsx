import {
  Dialog, DialogTitle, DialogContent, DialogActions,
  Button, Typography, Box,
} from '@mui/material';
import { WarningAmber } from '@mui/icons-material';

export const ConfirmDialog = ({ open, onClose, onConfirm, title, message, confirmLabel = 'Delete', loading }) => (
  <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
    <DialogTitle sx={{ pb: 1 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <WarningAmber sx={{ color: 'error.main', fontSize: 22 }} />
        {title}
      </Box>
    </DialogTitle>
    <DialogContent>
      <Typography variant="body1" color="text.secondary">{message}</Typography>
    </DialogContent>
    <DialogActions sx={{ px: 3, pb: 2, gap: 1 }}>
      <Button onClick={onClose} variant="outlined" disabled={loading}>Cancel</Button>
      <Button
        onClick={onConfirm}
        variant="contained"
        color="error"
        disabled={loading}
        sx={{ background: 'linear-gradient(135deg, #EF4444 0%, #B91C1C 100%)' }}
      >
        {loading ? 'Processing…' : confirmLabel}
      </Button>
    </DialogActions>
  </Dialog>
);