import { useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box, Grid, Typography, Button, Chip, Divider, Dialog, DialogTitle,
  DialogContent, DialogActions, TextField, Select, MenuItem, FormControl,
  InputLabel, Table, TableHead, TableBody, TableRow, TableCell,
  Skeleton, Alert, IconButton, Tooltip,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { Edit, Delete, Add, ArrowBack, LocationOn, Apartment } from '@mui/icons-material';
import { propertyAPI, unitAPI } from '../../api';
import { useApi } from '../../hooks/useApi';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/common/StatCard';
import { StatusChip } from '../../components/common/StatusChip';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { formatNaira, formatDate, occupancyColor, getErrorMessage } from '../../utils';
import { useToast } from '../../context/ToastContext';

const UNIT_INIT = { identifier: '', floor: '', size: '', bedrooms: '', bathrooms: '', description: '' };

export default function PropertyDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { success, error: showError } = useToast();

  const fetchFn = useCallback(() => propertyAPI.get(id), [id]);
  const { data: property, loading, error, refetch } = useApi(fetchFn, [id]);

  const [editOpen, setEditOpen]     = useState(false);
  const [unitOpen, setUnitOpen]     = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editForm, setEditForm]     = useState({});
  const [unitForm, setUnitForm]     = useState(UNIT_INIT);
  const [saving, setSaving]         = useState(false);
  const [deleting, setDeleting]     = useState(false);

  const openEdit = () => {
    setEditForm({ name: property.name, address: property.address, city: property.city, state: property.state, type: property.type, category: property.category || '', totalUnits: property.totalUnits, description: property.description || '', status: property.status });
    setEditOpen(true);
  };

  const handleEdit = async () => {
    setSaving(true);
    try {
      await propertyAPI.update(id, editForm);
      success('Property updated');
      setEditOpen(false);
      refetch();
    } catch (err) { showError(getErrorMessage(err)); }
    finally { setSaving(false); }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await propertyAPI.delete(id);
      success('Property deleted');
      navigate('/properties');
    } catch (err) { showError(getErrorMessage(err)); setDeleting(false); }
  };

  const handleAddUnit = async () => {
    if (!unitForm.identifier) { showError('Unit identifier is required'); return; }
    setSaving(true);
    try {
      await unitAPI.create({ ...unitForm, propertyId: id });
      success('Unit added');
      setUnitOpen(false);
      setUnitForm(UNIT_INIT);
      refetch();
    } catch (err) { showError(getErrorMessage(err)); }
    finally { setSaving(false); }
  };

  if (loading) return (
    <Box>
      <Skeleton height={40} width={200} sx={{ mb: 2, bgcolor: 'rgba(255,255,255,0.04)' }} />
      <Grid container spacing={2.5}>
        {Array.from({ length: 4 }).map((_, i) => <Grid item xs={6} sm={3} key={i}><Skeleton height={100} sx={{ borderRadius: 2, bgcolor: 'rgba(255,255,255,0.04)' }} /></Grid>)}
      </Grid>
    </Box>
  );
  if (error) return <Alert severity="error">{error}</Alert>;
  if (!property) return null;

  const occupied = property.units?.filter((u) => u.status === 'occupied').length || 0;
  const vacant   = property.units?.filter((u) => u.status === 'vacant').length || 0;
  const rate     = property.units?.length ? ((occupied / property.units.length) * 100).toFixed(1) : 0;

  return (
    <Box>
      <PageHeader
        title={property.name}
        subtitle={`${property.address}, ${property.city}, ${property.state}`}
        breadcrumbs={[{ label: 'Dashboard', href: '/' }, { label: 'Properties', href: '/properties' }, { label: property.name }]}
      />

      {/* Action buttons */}
      <Box sx={{ display: 'flex', gap: 1.5, mb: 3 }}>
        <Button variant="outlined" startIcon={<Edit sx={{ fontSize: '15px !important' }} />} onClick={openEdit} size="small">Edit</Button>
        <Button variant="outlined" startIcon={<Add sx={{ fontSize: '15px !important' }} />} onClick={() => setUnitOpen(true)} size="small">Add Unit</Button>
        <Button variant="outlined" color="error" startIcon={<Delete sx={{ fontSize: '15px !important' }} />} onClick={() => setDeleteOpen(true)} size="small">Delete</Button>
      </Box>

      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        <Grid item xs={6} sm={3}><StatCard label="Total Units"   value={property.units?.length || 0} icon={Apartment} color="#38BDF8" /></Grid>
        <Grid item xs={6} sm={3}><StatCard label="Occupied"      value={occupied} icon={Apartment} color="#22A34C" /></Grid>
        <Grid item xs={6} sm={3}><StatCard label="Vacant"        value={vacant}   icon={Apartment} color="#F59E0B" /></Grid>
        <Grid item xs={6} sm={3}><StatCard label="Occupancy Rate" value={`${rate}%`} color={occupancyColor(rate)} /></Grid>
      </Grid>

      {/* Info card */}
      <Box sx={{ p: 3, borderRadius: 2, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', mb: 3 }}>
        <Box sx={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
          {[
            ['Type',      property.type],
            ['Category',  property.category || '—'],
            ['Status',    null, <StatusChip status={property.status} />],
            ['Created',   formatDate(property.createdAt)],
          ].map(([label, value, node]) => (
            <Box key={label}>
              <Typography variant="caption" color="text.disabled" sx={{ display: 'block', mb: 0.5 }}>{label}</Typography>
              {node || <Typography sx={{ fontSize: '0.88rem', fontWeight: 600, textTransform: 'capitalize' }}>{value}</Typography>}
            </Box>
          ))}
        </Box>
        {property.description && (
          <>
            <Divider sx={{ my: 2 }} />
            <Typography variant="body2" color="text.secondary">{property.description}</Typography>
          </>
        )}
      </Box>

      {/* Units table */}
      <Box sx={{ borderRadius: 2, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', overflow: 'hidden' }}>
        <Box sx={{ px: 3, py: 2 }}>
          <Typography variant="h6">Units</Typography>
        </Box>
        <Divider />
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Identifier</TableCell>
              <TableCell>Floor</TableCell>
              <TableCell>Size (sqm)</TableCell>
              <TableCell>Bedrooms</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Current Tenant</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {property.units?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} align="center" sx={{ py: 4, color: 'text.secondary' }}>No units added yet</TableCell>
              </TableRow>
            ) : (
              property.units?.map((unit) => {
                const activeLease = unit.leases?.find((l) => l.status === 'active');
                return (
                  <TableRow key={unit.id}>
                    <TableCell sx={{ fontFamily: '"Syne", sans-serif', fontWeight: 700, fontSize: '0.82rem', color: 'text.primary' }}>{unit.identifier}</TableCell>
                    <TableCell>{unit.floor || '—'}</TableCell>
                    <TableCell>{unit.size || '—'}</TableCell>
                    <TableCell>{unit.bedrooms ?? '—'}</TableCell>
                    <TableCell><StatusChip status={unit.status} /></TableCell>
                    <TableCell>
                      {activeLease
                        ? <Typography sx={{ fontSize: '0.82rem' }}>{activeLease.tenant.firstName} {activeLease.tenant.lastName}</Typography>
                        : <Typography variant="body2" color="text.disabled">—</Typography>
                      }
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </Box>

      {/* Edit Dialog */}
      <Dialog open={editOpen} onClose={() => setEditOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Edit Property</DialogTitle>
        <DialogContent sx={{ pt: '16px !important', display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Grid container spacing={2}>
            {[['name','Property Name'], ['address','Address'], ['city','City'], ['state','State'], ['category','Category']].map(([key, label]) => (
              <Grid item xs={key === 'address' || key === 'name' ? 12 : 6} key={key}>
                <TextField label={label} fullWidth value={editForm[key] || ''} onChange={(e) => setEditForm((p) => ({ ...p, [key]: e.target.value }))} />
              </Grid>
            ))}
            <Grid item xs={6}>
              <FormControl fullWidth size="small">
                <InputLabel>Type</InputLabel>
                <Select value={editForm.type || ''} label="Type" onChange={(e) => setEditForm((p) => ({ ...p, type: e.target.value }))}>
                  <MenuItem value="residential">Residential</MenuItem>
                  <MenuItem value="commercial">Commercial</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={6}>
              <FormControl fullWidth size="small">
                <InputLabel>Status</InputLabel>
                <Select value={editForm.status || ''} label="Status" onChange={(e) => setEditForm((p) => ({ ...p, status: e.target.value }))}>
                  <MenuItem value="active">Active</MenuItem>
                  <MenuItem value="inactive">Inactive</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <TextField label="Description" fullWidth multiline rows={2} value={editForm.description || ''} onChange={(e) => setEditForm((p) => ({ ...p, description: e.target.value }))} />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button onClick={() => setEditOpen(false)} variant="outlined" disabled={saving}>Cancel</Button>
          <Button onClick={handleEdit} variant="contained" disabled={saving}>{saving ? 'Saving…' : 'Save Changes'}</Button>
        </DialogActions>
      </Dialog>

      {/* Add Unit Dialog */}
      <Dialog open={unitOpen} onClose={() => setUnitOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Add Unit</DialogTitle>
        <DialogContent sx={{ pt: '16px !important', display: 'flex', flexDirection: 'column', gap: 2 }}>
          <TextField label="Unit Identifier *" placeholder="e.g. UNIT-4B" fullWidth value={unitForm.identifier} onChange={(e) => setUnitForm((p) => ({ ...p, identifier: e.target.value }))} />
          <TextField label="Floor" placeholder="e.g. 4th Floor" fullWidth value={unitForm.floor} onChange={(e) => setUnitForm((p) => ({ ...p, floor: e.target.value }))} />
          <Grid container spacing={2}>
            <Grid item xs={4}><TextField label="Size (sqm)" type="number" fullWidth value={unitForm.size} onChange={(e) => setUnitForm((p) => ({ ...p, size: e.target.value }))} /></Grid>
            <Grid item xs={4}><TextField label="Bedrooms" type="number" fullWidth value={unitForm.bedrooms} onChange={(e) => setUnitForm((p) => ({ ...p, bedrooms: e.target.value }))} /></Grid>
            <Grid item xs={4}><TextField label="Bathrooms" type="number" fullWidth value={unitForm.bathrooms} onChange={(e) => setUnitForm((p) => ({ ...p, bathrooms: e.target.value }))} /></Grid>
          </Grid>
          <TextField label="Description" multiline rows={2} fullWidth value={unitForm.description} onChange={(e) => setUnitForm((p) => ({ ...p, description: e.target.value }))} />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button onClick={() => setUnitOpen(false)} variant="outlined" disabled={saving}>Cancel</Button>
          <Button onClick={handleAddUnit} variant="contained" disabled={saving}>{saving ? 'Adding…' : 'Add Unit'}</Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog open={deleteOpen} onClose={() => setDeleteOpen(false)} onConfirm={handleDelete} title="Delete Property" message={`Are you sure you want to delete "${property.name}"? This action cannot be undone.`} loading={deleting} />
    </Box>
  );
}