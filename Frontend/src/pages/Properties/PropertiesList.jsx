import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Grid, Typography, TextField, Select, MenuItem, FormControl, InputLabel,
  InputAdornment, Button, Card, CardContent, CardActionArea, LinearProgress,
  Chip, Skeleton, Alert, Dialog, DialogTitle, DialogContent, DialogActions,
} from '@mui/material';
import { Search, Add, Apartment, LocationOn } from '@mui/icons-material';
import { alpha } from '@mui/material/styles';
import { propertyAPI } from '../../api';
import { usePaginatedApi } from '../../hooks/useApi';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusChip } from '../../components/common/StatusChip';
import { formatNaira, occupancyColor, getErrorMessage } from '../../utils';
import { useToast } from '../../context/ToastContext';

const FORM_INIT = { name: '', address: '', city: '', state: '', type: 'residential', category: '', totalUnits: 1, description: '' };

export default function PropertiesList() {
  const navigate = useNavigate();
  const { success, error: showError } = useToast();

  const { data: properties, loading, error, refetch, updateParams } = usePaginatedApi(
    useCallback((p) => propertyAPI.list(p), [])
  );

  const [search, setSearch]     = useState('');
  const [typeFilter, setType]   = useState('');
  const [open, setOpen]         = useState(false);
  const [form, setForm]         = useState(FORM_INIT);
  const [saving, setSaving]     = useState(false);

  const handleSearch = (v) => { setSearch(v); updateParams({ search: v, type: typeFilter }); };
  const handleType   = (v) => { setType(v);   updateParams({ search, type: v }); };

  const handleSave = async () => {
    if (!form.name || !form.address || !form.city || !form.state) {
      showError('Name, address, city and state are required'); return;
    }
    setSaving(true);
    try {
      await propertyAPI.create({ ...form, totalUnits: parseInt(form.totalUnits) });
      success('Property created successfully');
      setOpen(false);
      setForm(FORM_INIT);
      refetch();
    } catch (err) {
      showError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box>
      <PageHeader
        title="Property Registry"
        subtitle="Official Asset Register — Real-time portfolio management"
        breadcrumbs={[{ label: 'Dashboard', href: '/' }, { label: 'Properties' }]}
        action={() => setOpen(true)}
        actionLabel="Add Property"
      />

      {/* Filters */}
      <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap' }}>
        <TextField
          placeholder="Search properties…"
          value={search}
          onChange={(e) => handleSearch(e.target.value)}
          sx={{ flex: 1, minWidth: 220 }}
          InputProps={{ startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 18, color: 'text.disabled' }} /></InputAdornment> }}
        />
        <FormControl sx={{ minWidth: 150 }} size="small">
          <InputLabel>Type</InputLabel>
          <Select value={typeFilter} label="Type" onChange={(e) => handleType(e.target.value)}>
            <MenuItem value="">All Types</MenuItem>
            <MenuItem value="residential">Residential</MenuItem>
            <MenuItem value="commercial">Commercial</MenuItem>
          </Select>
        </FormControl>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <Grid container spacing={2.5}>
        {loading
          ? Array.from({ length: 6 }).map((_, i) => (
              <Grid item xs={12} sm={6} lg={4} key={i}>
                <Skeleton variant="rectangular" height={220} sx={{ borderRadius: 2, bgcolor: 'rgba(255,255,255,0.04)' }} />
              </Grid>
            ))
          : properties?.map((property) => {
              const occ = property.occupiedUnits || 0;
              const total = property._count?.units || property.units?.length || 0;
              const rate  = total > 0 ? ((occ / total) * 100).toFixed(0) : 0;

              return (
                <Grid item xs={12} sm={6} lg={4} key={property.id}>
                  <Card sx={{ height: '100%', cursor: 'pointer', transition: 'transform 0.15s, border-color 0.15s', '&:hover': { transform: 'translateY(-2px)', borderColor: alpha('#22A34C', 0.3) } }}>
                    <CardActionArea onClick={() => navigate(`/properties/${property.id}`)} sx={{ p: 0 }}>
                      {/* Color bar header */}
                      <Box sx={{ height: 6, background: `linear-gradient(90deg, #1B6B3A 0%, #22A34C ${rate}%, rgba(255,255,255,0.06) ${rate}%)` }} />
                      <CardContent sx={{ p: 2.5 }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}>
                          <Box>
                            <Typography sx={{ fontSize: '0.65rem', fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'text.secondary', mb: 0.5 }}>
                              {property.type} · {property.category || 'General'}
                            </Typography>
                            <Typography variant="h6" sx={{ fontSize: '1rem', lineHeight: 1.2 }}>{property.name}</Typography>
                          </Box>
                          <StatusChip status={property.status} />
                        </Box>

                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 2 }}>
                          <LocationOn sx={{ fontSize: 13, color: 'text.disabled' }} />
                          <Typography variant="body2">{property.city}, {property.state}</Typography>
                        </Box>

                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                          <Typography variant="body2" color="text.secondary">Occupancy</Typography>
                          <Typography sx={{ fontSize: '0.82rem', fontWeight: 700, color: occupancyColor(rate) }}>{rate}%</Typography>
                        </Box>
                        <LinearProgress variant="determinate" value={parseFloat(rate)} sx={{ mb: 2, height: 4 }} />

                        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                          <Box sx={{ textAlign: 'center', flex: 1, borderRight: '1px solid', borderColor: 'divider' }}>
                            <Typography sx={{ fontFamily: '"Syne", sans-serif', fontWeight: 700, fontSize: '1.1rem', color: 'text.primary' }}>{total}</Typography>
                            <Typography variant="body2">Total</Typography>
                          </Box>
                          <Box sx={{ textAlign: 'center', flex: 1, borderRight: '1px solid', borderColor: 'divider' }}>
                            <Typography sx={{ fontFamily: '"Syne", sans-serif', fontWeight: 700, fontSize: '1.1rem', color: '#22A34C' }}>{occ}</Typography>
                            <Typography variant="body2">Occupied</Typography>
                          </Box>
                          <Box sx={{ textAlign: 'center', flex: 1 }}>
                            <Typography sx={{ fontFamily: '"Syne", sans-serif', fontWeight: 700, fontSize: '1.1rem', color: '#38BDF8' }}>{property.vacantUnits || 0}</Typography>
                            <Typography variant="body2">Vacant</Typography>
                          </Box>
                        </Box>
                      </CardContent>
                    </CardActionArea>
                  </Card>
                </Grid>
              );
            })}
      </Grid>

      {/* Add Property Dialog */}
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add New Property</DialogTitle>
        <DialogContent sx={{ pt: '16px !important', display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Grid container spacing={2}>
            <Grid item xs={12}>
              <TextField label="Property Name *" fullWidth value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} />
            </Grid>
            <Grid item xs={12}>
              <TextField label="Address *" fullWidth value={form.address} onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))} />
            </Grid>
            <Grid item xs={6}>
              <TextField label="City *" fullWidth value={form.city} onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))} />
            </Grid>
            <Grid item xs={6}>
              <TextField label="State *" fullWidth value={form.state} onChange={(e) => setForm((p) => ({ ...p, state: e.target.value }))} />
            </Grid>
            <Grid item xs={6}>
              <FormControl fullWidth size="small">
                <InputLabel>Type *</InputLabel>
                <Select value={form.type} label="Type *" onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}>
                  <MenuItem value="residential">Residential</MenuItem>
                  <MenuItem value="commercial">Commercial</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={6}>
              <TextField label="Category" placeholder="e.g. apartment, office" fullWidth value={form.category} onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))} />
            </Grid>
            <Grid item xs={6}>
              <TextField label="Total Units" type="number" fullWidth value={form.totalUnits} onChange={(e) => setForm((p) => ({ ...p, totalUnits: e.target.value }))} inputProps={{ min: 1 }} />
            </Grid>
            <Grid item xs={12}>
              <TextField label="Description" fullWidth multiline rows={2} value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button onClick={() => setOpen(false)} variant="outlined" disabled={saving}>Cancel</Button>
          <Button onClick={handleSave} variant="contained" disabled={saving}>{saving ? 'Saving…' : 'Create Property'}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}