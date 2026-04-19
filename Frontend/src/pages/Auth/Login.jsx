import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Typography, TextField, Button, Alert,
  InputAdornment, IconButton, CircularProgress,
} from '@mui/material';
import { Visibility, VisibilityOff, LockOutlined } from '@mui/icons-material';
import { alpha } from '@mui/material/styles';
import { useAuth } from '../../context/AuthContext';
import { getErrorMessage } from '../../utils';

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [form, setForm]         = useState({ email: '', password: '' });
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState('');

  const handleChange = (e) => {
    setForm((p) => ({ ...p, [e.target.name]: e.target.value }));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.email || !form.password) { setError('Both fields are required'); return; }
    setLoading(true);
    try {
      await login(form.email, form.password);
      navigate('/');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        bgcolor: 'background.default',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Left decorative panel */}
      <Box
        sx={{
          display: { xs: 'none', md: 'flex' },
          width: '45%',
          flexDirection: 'column',
          justifyContent: 'space-between',
          p: 5,
          background: 'linear-gradient(160deg, #0D1B2A 0%, #1B6B3A 60%, #0D1B2A 100%)',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {/* Grid pattern overlay */}
        <Box sx={{
          position: 'absolute', inset: 0, opacity: 0.06,
          backgroundImage: 'linear-gradient(rgba(255,255,255,.4) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.4) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }} />

        <Box sx={{ position: 'relative' }}>
          <Typography sx={{ fontFamily: '"Syne", sans-serif', fontWeight: 800, fontSize: '1rem', letterSpacing: '0.15em', color: 'rgba(255,255,255,0.9)' }}>
            OKOLOTZ MULTIBIZ
          </Typography>
          <Typography sx={{ fontSize: '0.7rem', letterSpacing: '0.12em', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', mt: 0.5 }}>
            Company Limited
          </Typography>
        </Box>

        <Box sx={{ position: 'relative' }}>
          <Typography sx={{ fontSize: '0.65rem', letterSpacing: '0.12em', textTransform: 'uppercase', color: '#22A34C', mb: 1.5, fontWeight: 600 }}>
            Institutional Oversight
          </Typography>
          <Typography variant="h2" sx={{ color: '#fff', fontSize: { md: '2.2rem', lg: '2.8rem' }, lineHeight: 1.1, mb: 2 }}>
            Command &<br />Control Center
          </Typography>
          <Typography sx={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.85rem', maxWidth: 320, lineHeight: 1.7 }}>
            Real-time property management, lease tracking, and institutional yield analysis for Okolotz Multibiz Co. Ltd.
          </Typography>
        </Box>

        <Box sx={{ display: 'flex', gap: 3, position: 'relative' }}>
          {[['₦42.8M', 'Portfolio Value'], ['94.2%', 'Occupancy Rate'], ['142', 'Active Leases']].map(([val, label]) => (
            <Box key={label}>
              <Typography sx={{ fontFamily: '"Syne", sans-serif', fontWeight: 800, fontSize: '1.3rem', color: '#fff' }}>{val}</Typography>
              <Typography sx={{ fontSize: '0.65rem', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.4)', mt: 0.25 }}>{label}</Typography>
            </Box>
          ))}
        </Box>
      </Box>

      {/* Right login form */}
      <Box
        sx={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          p: { xs: 3, md: 5 },
        }}
      >
        <Box sx={{ width: '100%', maxWidth: 380 }}>
          {/* Mobile logo */}
          <Box sx={{ display: { md: 'none' }, mb: 4 }}>
            <Typography sx={{ fontFamily: '"Syne", sans-serif', fontWeight: 800, fontSize: '1.1rem', letterSpacing: '0.1em' }}>
              OKOLOTZ MULTIBIZ
            </Typography>
          </Box>

          <Box sx={{ mb: 4 }}>
            <Typography variant="overline" sx={{ color: 'primary.main', mb: 1, display: 'block' }}>
              Secure Access Portal
            </Typography>
            <Typography variant="h4" sx={{ mb: 0.75 }}>Welcome back</Typography>
            <Typography variant="body2" color="text.secondary">
              Sign in to your institutional account
            </Typography>
          </Box>

          {error && (
            <Alert severity="error" sx={{ mb: 3, fontSize: '0.8rem' }} onClose={() => setError('')}>
              {error}
            </Alert>
          )}

          <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField
              label="Email address"
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              autoComplete="email"
              autoFocus
              fullWidth
              disabled={loading}
            />

            <TextField
              label="Password"
              name="password"
              type={showPass ? 'text' : 'password'}
              value={form.password}
              onChange={handleChange}
              autoComplete="current-password"
              fullWidth
              disabled={loading}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton size="small" onClick={() => setShowPass((p) => !p)} edge="end">
                      {showPass ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />

            <Button
              type="submit"
              variant="contained"
              fullWidth
              size="large"
              disabled={loading}
              sx={{ mt: 1, py: 1.4 }}
            >
              {loading ? <CircularProgress size={20} color="inherit" /> : 'Sign In'}
            </Button>
          </Box>

          <Box sx={{ mt: 4, pt: 3, borderTop: '1px solid', borderColor: 'divider', display: 'flex', alignItems: 'center', gap: 1 }}>
            <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#22A34C', boxShadow: '0 0 6px #22A34C' }} />
            <Typography sx={{ fontSize: '0.7rem', letterSpacing: '0.08em', textTransform: 'uppercase', color: 'text.secondary' }}>
              System Operational — AES-256 Encrypted
            </Typography>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}