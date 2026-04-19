import { useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box, Grid, Typography, Button, Avatar, Divider, Table, TableHead,
  TableBody, TableRow, TableCell, Skeleton, Alert, Dialog, DialogTitle,
  DialogContent, DialogActions, TextField, FormControl, InputLabel,
  Select, MenuItem, Tabs, Tab,
} from '@mui/material';
import { Edit, Delete, ArrowBack } from '@mui/icons-material';
import { tenantAPI } from '../../api';
import { useApi } from '../../hooks/useApi';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusChip } from '../../components/common/StatusChip';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { formatDate, formatNaira, getInitials, getErrorMessage } from '../../utils';
import { useToast } from '../../context/ToastContext';

export default function TenantDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { success, error: showError } = useToast();

  const fetchFn = useCallback(() => tenantAPI.get(id), [id]);
  const { data: tenant, loading, error, refetch } = useApi(fetchFn, [id]);

  const [tab, setTab]           = useState(0);
  const [editOpen, setEditOpen] = useState(false);
  const [delOpen, setDelOpen]   = useState(false);
  const [editForm, setEditForm] = useState({});
  const [saving, setSaving]     = useState(false);
  const [deleting, setDeleting] = useState(false);

  const openEdit = () => {
    setEditForm({ firstName: tenant.firstName, lastName: tenant.lastName, email: tenant.email || '', phone: tenant.phone, nin: tenant.nin || '', occupation: tenant.occupation || '', company: tenant.company || '', address: tenant.address || '', tier: tenant.tier });
    setEditOpen(true);
  };

  const handleEdit = async () => {
    setSaving(true);
    try {
      await tenantAPI.update(id, editForm);
      success('Tenant updated');
      setEditOpen(false);
      refetch();
    } catch (err) { showError(getErrorMessage(err)); }
    finally { setSaving(false); }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await tenantAPI.delete(id);
      success('Tenant deleted');
      navigate('/tenants');
    } catch (err) { showError(getErrorMessage(err)); setDeleting(false); }
  };

  if (loading) return (
    <Box>
      <Skeleton height={40} width={200} sx={{ mb: 2, bgcolor: 'rgba(255,255,255,0.04)' }} />
      <Skeleton variant="rectangular" height={180} sx={{ borderRadius: 2, bgcolor: 'rgba(255,255,255,0.04)' }} />
    </Box>
  );
  if (error) return <Alert severity="error">{error}</Alert>;
  if (!tenant) return null;

  const fullName = `${tenant.firstName} ${tenant.lastName}`;

  return (
    <Box>
      <PageHeader
        title={fullName}
        breadcrumbs={[{ label: 'Dashboard', href: '/' }, { label: 'Tenants', href: '/tenants' }, { label: fullName }]}
      />

      <Box sx={{ display: 'flex', gap: 1.5, mb: 3 }}>
        <Button variant="outlined" startIcon={<Edit sx={{ fontSize: '15px !important' }} />} onClick={openEdit} size="small">Edit</Button>
        <Button variant="outlined" color="error" startIcon={<Delete sx={{ fontSize: '15px !important' }} />} onClick={() => setDelOpen(true)} size="small">Delete</Button>
      </Box>

      {/* Profile card */}
      <Box sx={{ p: 3, borderRadius: 2, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2.5, mb: 3 }}>
          <Avatar sx={{ width: 56, height: 56, bgcolor: 'primary.dark', fontSize: '1.2rem', fontWeight: 700, fontFamily: '"Syne", sans-serif' }}>
            {getInitials(tenant.firstName, tenant.lastName)}
          </Avatar>
          <Box>
            <Typography variant="h5">{fullName}</Typography>
            <Typography variant="body2" color="text.secondary">{tenant.occupation || 'Tenant'}{tenant.company ? ` · ${tenant.company}` : ''}</Typography>
          </Box>
        </Box>
        <Grid container spacing={3}>
          {[
            ['Phone',      tenant.phone],
            ['Email',      tenant.email || '—'],
            ['NIN',        tenant.nin   || '—'],
            ['Tier',       tenant.tier],
            ['Address',    tenant.address || '—'],
            ['Joined',     formatDate(tenant.createdAt)],
          ].map(([label, value]) => (
            <Grid item xs={6} sm={4} key={label}>
              <Typography variant="caption" color="text.disabled" sx={{ display: 'block', mb: 0.3 }}>{label}</Typography>
              <Typography sx={{ fontSize: '0.85rem', fontWeight: 500, textTransform: label === 'Tier' ? 'uppercase' : 'none' }}>{value}</Typography>
            </Grid>
          ))}
        </Grid>
      </Box>

      {/* Tabs */}
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2, borderBottom: '1px solid', borderColor: 'divider', '& .MuiTab-root': { fontSize: '0.78rem', fontWeight: 600, letterSpacing: '0.06em', minHeight: 42 } }}>
        <Tab label={`Leases (${tenant.leases?.length || 0})`} />
        <Tab label={`Documents (${tenant.documents?.length || 0})`} />
      </Tabs>

      {tab === 0 && (
        <Box sx={{ borderRadius: 2, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', overflow: 'hidden' }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Ref No.</TableCell>
                <TableCell>Property / Unit</TableCell>
                <TableCell>Period</TableCell>
                <TableCell>Rent</TableCell>
                <TableCell>Frequency</TableCell>
                <TableCell>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {tenant.leases?.length === 0 ? (
                <TableRow><TableCell colSpan={6} align="center" sx={{ py: 4, color: 'text.secondary' }}>No leases found</TableCell></TableRow>
              ) : (
                tenant.leases?.map((lease) => (
                  <TableRow key={lease.id} sx={{ cursor: 'pointer' }} onClick={() => navigate(`/leases/${lease.id}`)}>
                    <TableCell sx={{ fontFamily: '"Syne", sans-serif', fontWeight: 700, fontSize: '0.8rem' }}>{lease.referenceNo}</TableCell>
                    <TableCell>
                      <Typography sx={{ fontSize: '0.83rem', fontWeight: 500 }}>{lease.unit?.property?.name}</Typography>
                      <Typography variant="body2">{lease.unit?.identifier}</Typography>
                    </TableCell>
                    <TableCell sx={{ fontSize: '0.8rem', color: 'text.secondary' }}>{formatDate(lease.startDate)} → {formatDate(lease.endDate)}</TableCell>
                    <TableCell sx={{ fontFamily: '"Syne", sans-serif', fontWeight: 700, fontSize: '0.85rem' }}>{formatNaira(lease.rentAmount)}</TableCell>
                    <TableCell sx={{ fontSize: '0.78rem', textTransform: 'capitalize' }}>{lease.paymentFrequency}</TableCell>
                    <TableCell><StatusChip status={lease.status} /></TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Box>
      )}

      {tab === 1 && (
        <Box sx={{ p: 3, borderRadius: 2, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}>
          {tenant.documents?.length === 0
            ? <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>No documents uploaded</Typography>
            : tenant.documents?.map((doc) => (
                <Box key={doc.id} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
                  <Box>
                    <Typography sx={{ fontSize: '0.85rem', fontWeight: 500 }}>{doc.name}</Typography>
                    <Typography variant="body2">{doc.type} · {formatDate(doc.uploadedAt)}</Typography>
                  </Box>
                  <Button size="small" variant="outlined" href={doc.fileUrl} target="_blank" sx={{ fontSize: '0.7rem' }}>View</Button>
                </Box>
              ))
          }
        </Box>
      )}

      {/* Edit Dialog */}
      <Dialog open={editOpen} onClose={() => setEditOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Edit Tenant</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          <Grid container spacing={2}>
            <Grid item xs={6}><TextField label="First Name" fullWidth value={editForm.firstName || ''} onChange={(e) => setEditForm((p) => ({ ...p, firstName: e.target.value }))} /></Grid>
            <Grid item xs={6}><TextField label="Last Name"  fullWidth value={editForm.lastName  || ''} onChange={(e) => setEditForm((p) => ({ ...p, lastName:  e.target.value }))} /></Grid>
            <Grid item xs={6}><TextField label="Phone"      fullWidth value={editForm.phone     || ''} onChange={(e) => setEditForm((p) => ({ ...p, phone:     e.target.value }))} /></Grid>
            <Grid item xs={6}><TextField label="Email"      fullWidth value={editForm.email     || ''} onChange={(e) => setEditForm((p) => ({ ...p, email:     e.target.value }))} /></Grid>
            <Grid item xs={6}><TextField label="NIN"        fullWidth value={editForm.nin       || ''} onChange={(e) => setEditForm((p) => ({ ...p, nin:       e.target.value }))} /></Grid>
            <Grid item xs={6}><TextField label="Occupation" fullWidth value={editForm.occupation|| ''} onChange={(e) => setEditForm((p) => ({ ...p, occupation: e.target.value }))} /></Grid>
            <Grid item xs={6}><TextField label="Company"    fullWidth value={editForm.company   || ''} onChange={(e) => setEditForm((p) => ({ ...p, company:   e.target.value }))} /></Grid>
            <Grid item xs={6}>
              <FormControl fullWidth size="small">
                <InputLabel>Tier</InputLabel>
                <Select value={editForm.tier || 'standard'} label="Tier" onChange={(e) => setEditForm((p) => ({ ...p, tier: e.target.value }))}>
                  <MenuItem value="standard">Standard</MenuItem>
                  <MenuItem value="tier1">Tier 1</MenuItem>
                  <MenuItem value="tier2">Tier 2</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}><TextField label="Address" fullWidth value={editForm.address || ''} onChange={(e) => setEditForm((p) => ({ ...p, address: e.target.value }))} /></Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button onClick={() => setEditOpen(false)} variant="outlined" disabled={saving}>Cancel</Button>
          <Button onClick={handleEdit} variant="contained" disabled={saving}>{saving ? 'Saving…' : 'Save Changes'}</Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog open={delOpen} onClose={() => setDelOpen(false)} onConfirm={handleDelete} title="Delete Tenant" message={`Delete "${fullName}"? This cannot be undone.`} loading={deleting} />
    </Box>
  );
}