import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Typography, TextField, Button, Table, TableHead, TableBody,
  TableRow, TableCell, InputAdornment, Avatar, Skeleton, Alert,
  Dialog, DialogTitle, DialogContent, DialogActions, Grid,
  FormControl, InputLabel, Select, MenuItem, Chip,
} from '@mui/material';
import { Search, Add } from '@mui/icons-material';
import { tenantAPI } from '../../api';
import { usePaginatedApi } from '../../hooks/useApi';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusChip } from '../../components/common/StatusChip';
import { formatDate, getInitials, getErrorMessage } from '../../utils';
import { useToast } from '../../context/ToastContext';

const FORM_INIT = { firstName: '', lastName: '', email: '', phone: '', nin: '', occupation: '', company: '', address: '', tier: 'standard' };

export default function TenantsList() {
  const navigate = useNavigate();
  const { success, error: showError } = useToast();

  const { data: tenants, loading, error, refetch, updateParams } = usePaginatedApi(
    useCallback((p) => tenantAPI.list(p), [])
  );

  const [search, setSearch] = useState('');
  const [open, setOpen]     = useState(false);
  const [form, setForm]     = useState(FORM_INIT);
  const [saving, setSaving] = useState(false);

  const handleSearch = (v) => { setSearch(v); updateParams({ search: v }); };

  const handleSave = async () => {
    if (!form.firstName || !form.lastName || !form.phone) {
      showError('First name, last name and phone are required'); return;
    }
    setSaving(true);
    try {
      await tenantAPI.create(form);
      success('Tenant added successfully');
      setOpen(false);
      setForm(FORM_INIT);
      refetch();
    } catch (err) { showError(getErrorMessage(err)); }
    finally { setSaving(false); }
  };

  return (
    <Box>
      <PageHeader
        title="Tenant Registry"
        subtitle="Manage all tenants across your portfolio"
        breadcrumbs={[{ label: 'Dashboard', href: '/' }, { label: 'Tenants' }]}
        action={() => setOpen(true)}
        actionLabel="Add Tenant"
      />

      <Box sx={{ display: 'flex', gap: 2, mb: 3 }}>
        <TextField
          placeholder="Search tenants…"
          value={search}
          onChange={(e) => handleSearch(e.target.value)}
          sx={{ flex: 1, maxWidth: 400 }}
          InputProps={{ startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 18, color: 'text.disabled' }} /></InputAdornment> }}
        />
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <Box sx={{ borderRadius: 2, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', overflow: 'hidden' }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Tenant</TableCell>
              <TableCell>Phone</TableCell>
              <TableCell>Company</TableCell>
              <TableCell>Tier</TableCell>
              <TableCell>Active Lease</TableCell>
              <TableCell>Joined</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading
              ? Array.from({ length: 6 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 6 }).map((_, j) => (
                      <TableCell key={j}><Skeleton height={20} sx={{ bgcolor: 'rgba(255,255,255,0.04)' }} /></TableCell>
                    ))}
                  </TableRow>
                ))
              : tenants?.map((tenant) => {
                  const activeLease = tenant.leases?.[0];
                  return (
                    <TableRow key={tenant.id} sx={{ cursor: 'pointer' }} onClick={() => navigate(`/tenants/${tenant.id}`)}>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                          <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.dark', fontSize: '0.72rem', fontWeight: 700 }}>
                            {getInitials(tenant.firstName, tenant.lastName)}
                          </Avatar>
                          <Box>
                            <Typography sx={{ fontSize: '0.85rem', fontWeight: 600, color: 'text.primary' }}>
                              {tenant.firstName} {tenant.lastName}
                            </Typography>
                            <Typography variant="body2">{tenant.email || '—'}</Typography>
                          </Box>
                        </Box>
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.83rem' }}>{tenant.phone}</TableCell>
                      <TableCell sx={{ fontSize: '0.83rem' }}>{tenant.company || '—'}</TableCell>
                      <TableCell>
                        <Chip label={tenant.tier} size="small" sx={{ fontSize: '0.65rem', fontWeight: 700, letterSpacing: '0.06em', height: 20, borderRadius: 1 }} />
                      </TableCell>
                      <TableCell>
                        {activeLease
                          ? <Box>
                              <Typography sx={{ fontSize: '0.78rem', fontWeight: 600 }}>{activeLease.unit?.property?.name}</Typography>
                              <Typography variant="body2">{activeLease.unit?.identifier}</Typography>
                            </Box>
                          : <Typography variant="body2" color="text.disabled">No active lease</Typography>
                        }
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.78rem', color: 'text.secondary' }}>{formatDate(tenant.createdAt)}</TableCell>
                    </TableRow>
                  );
                })
            }
            {!loading && tenants?.length === 0 && (
              <TableRow><TableCell colSpan={6} align="center" sx={{ py: 4, color: 'text.secondary' }}>No tenants found</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </Box>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add New Tenant</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          <Grid container spacing={2}>
            <Grid item xs={6}><TextField label="First Name *" fullWidth value={form.firstName} onChange={(e) => setForm((p) => ({ ...p, firstName: e.target.value }))} /></Grid>
            <Grid item xs={6}><TextField label="Last Name *" fullWidth value={form.lastName} onChange={(e) => setForm((p) => ({ ...p, lastName: e.target.value }))} /></Grid>
            <Grid item xs={6}><TextField label="Phone *" fullWidth value={form.phone} onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))} /></Grid>
            <Grid item xs={6}><TextField label="Email" fullWidth value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} /></Grid>
            <Grid item xs={6}><TextField label="NIN" fullWidth value={form.nin} onChange={(e) => setForm((p) => ({ ...p, nin: e.target.value }))} /></Grid>
            <Grid item xs={6}><TextField label="Occupation" fullWidth value={form.occupation} onChange={(e) => setForm((p) => ({ ...p, occupation: e.target.value }))} /></Grid>
            <Grid item xs={6}><TextField label="Company" fullWidth value={form.company} onChange={(e) => setForm((p) => ({ ...p, company: e.target.value }))} /></Grid>
            <Grid item xs={6}>
              <FormControl fullWidth size="small">
                <InputLabel>Tier</InputLabel>
                <Select value={form.tier} label="Tier" onChange={(e) => setForm((p) => ({ ...p, tier: e.target.value }))}>
                  <MenuItem value="standard">Standard</MenuItem>
                  <MenuItem value="tier1">Tier 1</MenuItem>
                  <MenuItem value="tier2">Tier 2</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}><TextField label="Address" fullWidth value={form.address} onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))} /></Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button onClick={() => setOpen(false)} variant="outlined" disabled={saving}>Cancel</Button>
          <Button onClick={handleSave} variant="contained" disabled={saving}>{saving ? 'Saving…' : 'Add Tenant'}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}