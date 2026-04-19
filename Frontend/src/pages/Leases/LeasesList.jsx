import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Typography, TextField, Button, Table, TableHead, TableBody,
  TableRow, TableCell, InputAdornment, Select, MenuItem, FormControl,
  InputLabel, Skeleton, Alert, Dialog, DialogTitle, DialogContent,
  DialogActions, Grid, Chip,
} from '@mui/material';
import { Search, Add, Warning } from '@mui/icons-material';
import { alpha } from '@mui/material/styles';
import { leaseAPI, tenantAPI, unitAPI } from '../../api';
import { usePaginatedApi, useApi } from '../../hooks/useApi';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusChip } from '../../components/common/StatusChip';
import { formatNaira, formatDate, daysUntil, getErrorMessage } from '../../utils';
import { useToast } from '../../context/ToastContext';

const FORM_INIT = { tenantId: '', unitId: '', startDate: '', endDate: '', rentAmount: '', paymentFrequency: 'annual', notes: '' };

export default function LeasesList() {
  const navigate = useNavigate();
  const { success, error: showError } = useToast();

  const { data: leases, loading, error, refetch, updateParams } = usePaginatedApi(
    useCallback((p) => leaseAPI.list(p), [])
  );
  const { data: tenants } = useApi(useCallback(() => tenantAPI.list({ limit: 200 }), []), []);
  const { data: units }   = useApi(useCallback(() => unitAPI.list({ status: 'vacant', limit: 200 }), []), []);

  const [search, setSearch]     = useState('');
  const [status, setStatus]     = useState('');
  const [open, setOpen]         = useState(false);
  const [form, setForm]         = useState(FORM_INIT);
  const [saving, setSaving]     = useState(false);

  const handleSearch = (v) => { setSearch(v); updateParams({ search: v, status }); };
  const handleStatus = (v) => { setStatus(v); updateParams({ search, status: v }); };

  const handleSave = async () => {
    const { tenantId, unitId, startDate, endDate, rentAmount, paymentFrequency } = form;
    if (!tenantId || !unitId || !startDate || !endDate || !rentAmount || !paymentFrequency) {
      showError('All required fields must be filled'); return;
    }
    setSaving(true);
    try {
      const res = await leaseAPI.create(form);
      success('Lease created successfully');
      setOpen(false);
      setForm(FORM_INIT);
      refetch();
      navigate(`/leases/${res.data.data.id}`);
    } catch (err) { showError(getErrorMessage(err)); }
    finally { setSaving(false); }
  };

  const tenantOptions = Array.isArray(tenants) ? tenants : tenants?.data || [];
  const unitOptions   = Array.isArray(units)   ? units   : units?.data   || [];

  return (
    <Box>
      <PageHeader
        title="Lease Registry"
        subtitle="Centralized repository of all active and historical lease agreements"
        breadcrumbs={[{ label: 'Dashboard', href: '/' }, { label: 'Leases' }]}
        action={() => setOpen(true)}
        actionLabel="New Lease"
      />

      <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap' }}>
        <TextField
          placeholder="Search by ref, tenant…"
          value={search}
          onChange={(e) => handleSearch(e.target.value)}
          sx={{ flex: 1, minWidth: 220 }}
          InputProps={{ startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 18, color: 'text.disabled' }} /></InputAdornment> }}
        />
        <FormControl sx={{ minWidth: 160 }} size="small">
          <InputLabel>Status</InputLabel>
          <Select value={status} label="Status" onChange={(e) => handleStatus(e.target.value)}>
            <MenuItem value="">All</MenuItem>
            <MenuItem value="active">Active</MenuItem>
            <MenuItem value="expired">Expired</MenuItem>
            <MenuItem value="terminated">Terminated</MenuItem>
            <MenuItem value="renewal_sent">Renewal Sent</MenuItem>
          </Select>
        </FormControl>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <Box sx={{ borderRadius: 2, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', overflow: 'hidden' }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Ref No.</TableCell>
              <TableCell>Tenant</TableCell>
              <TableCell>Property / Unit</TableCell>
              <TableCell>Period</TableCell>
              <TableCell>Rent</TableCell>
              <TableCell>Frequency</TableCell>
              <TableCell align="center">Status</TableCell>
              <TableCell>Expires</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading
              ? Array.from({ length: 7 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 8 }).map((_, j) => (
                      <TableCell key={j}><Skeleton height={20} sx={{ bgcolor: 'rgba(255,255,255,0.04)' }} /></TableCell>
                    ))}
                  </TableRow>
                ))
              : leases?.map((lease) => {
                  const days = daysUntil(lease.endDate);
                  const expiringSoon = lease.status === 'active' && days >= 0 && days <= 30;
                  return (
                    <TableRow key={lease.id} sx={{ cursor: 'pointer', bgcolor: expiringSoon ? alpha('#F59E0B', 0.03) : 'transparent' }} onClick={() => navigate(`/leases/${lease.id}`)}>
                      <TableCell sx={{ fontFamily: '"Syne", sans-serif', fontWeight: 700, fontSize: '0.8rem', color: 'primary.light' }}>{lease.referenceNo}</TableCell>
                      <TableCell>
                        <Typography sx={{ fontSize: '0.83rem', fontWeight: 500, color: 'text.primary' }}>
                          {lease.tenant.firstName} {lease.tenant.lastName}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography sx={{ fontSize: '0.82rem' }}>{lease.unit?.property?.name}</Typography>
                        <Typography variant="body2">{lease.unit?.identifier}</Typography>
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.78rem', color: 'text.secondary', whiteSpace: 'nowrap' }}>
                        {formatDate(lease.startDate)} → {formatDate(lease.endDate)}
                      </TableCell>
                      <TableCell sx={{ fontFamily: '"Syne", sans-serif', fontWeight: 700, fontSize: '0.85rem', color: 'text.primary', whiteSpace: 'nowrap' }}>
                        {formatNaira(lease.rentAmount)}
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.75rem', textTransform: 'capitalize', color: 'text.secondary' }}>{lease.paymentFrequency}</TableCell>
                      <TableCell align="center"><StatusChip status={lease.status} /></TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          {expiringSoon && <Warning sx={{ fontSize: 13, color: 'warning.main' }} />}
                          <Typography sx={{ fontSize: '0.75rem', color: expiringSoon ? 'warning.main' : days < 0 ? 'error.main' : 'text.secondary', fontWeight: expiringSoon ? 700 : 400 }}>
                            {days < 0 ? `${Math.abs(days)}d ago` : `${days}d`}
                          </Typography>
                        </Box>
                      </TableCell>
                    </TableRow>
                  );
                })
            }
            {!loading && leases?.length === 0 && (
              <TableRow><TableCell colSpan={8} align="center" sx={{ py: 4, color: 'text.secondary' }}>No leases found</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </Box>

      {/* Create Lease Dialog */}
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Create New Lease</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          <Grid container spacing={2}>
            <Grid item xs={12}>
              <FormControl fullWidth size="small">
                <InputLabel>Tenant *</InputLabel>
                <Select value={form.tenantId} label="Tenant *" onChange={(e) => setForm((p) => ({ ...p, tenantId: e.target.value }))}>
                  {tenantOptions.map((t) => (
                    <MenuItem key={t.id} value={t.id}>{t.firstName} {t.lastName} — {t.phone}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <FormControl fullWidth size="small">
                <InputLabel>Vacant Unit *</InputLabel>
                <Select value={form.unitId} label="Vacant Unit *" onChange={(e) => setForm((p) => ({ ...p, unitId: e.target.value }))}>
                  {unitOptions.map((u) => (
                    <MenuItem key={u.id} value={u.id}>{u.property?.name} · {u.identifier}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={6}>
              <TextField label="Start Date *" type="date" fullWidth InputLabelProps={{ shrink: true }} value={form.startDate} onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))} />
            </Grid>
            <Grid item xs={6}>
              <TextField label="End Date *" type="date" fullWidth InputLabelProps={{ shrink: true }} value={form.endDate} onChange={(e) => setForm((p) => ({ ...p, endDate: e.target.value }))} />
            </Grid>
            <Grid item xs={6}>
              <TextField label="Rent Amount (₦) *" type="number" fullWidth value={form.rentAmount} onChange={(e) => setForm((p) => ({ ...p, rentAmount: e.target.value }))} inputProps={{ min: 0 }} />
            </Grid>
            <Grid item xs={6}>
              <FormControl fullWidth size="small">
                <InputLabel>Duration *</InputLabel>
                <Select value={form.paymentFrequency} label="Payment Frequency *" onChange={(e) => setForm((p) => ({ ...p, paymentFrequency: e.target.value }))}>
                  <MenuItem value="One Year">Annual</MenuItem>
                  <MenuItem value="Two Years">Two Years</MenuItem>
                  <MenuItem value="Three Years">Three Years</MenuItem>
                  <MenuItem value="Four Years">Four Years</MenuItem>
                  <MenuItem value="Five Years">Five Years</MenuItem>
                  <MenuItem value="Six Years">Six Years</MenuItem>
                  <MenuItem value="Seven Years">Seven Years</MenuItem>
                  <MenuItem value="Eight Years">Eight Years</MenuItem>
                  <MenuItem value="Nine Years">Nine Years</MenuItem>
                  <MenuItem value="Ten Years">Ten Years</MenuItem>
                  <MenuItem value="Eleven Years">Eleven Years</MenuItem>
                  <MenuItem value="Twelve Years">Twelve Years</MenuItem>
                  <MenuItem value="Thirteen Years">Thirteen Years</MenuItem>
                  <MenuItem value="Fourteen Years">Fourteen Years</MenuItem>
                  <MenuItem value="Fifteen Years">Fifteen Years</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <TextField label="Notes" multiline rows={2} fullWidth value={form.notes} onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))} />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button onClick={() => setOpen(false)} variant="outlined" disabled={saving}>Cancel</Button>
          <Button onClick={handleSave} variant="contained" disabled={saving}>{saving ? 'Creating…' : 'Create Lease'}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}