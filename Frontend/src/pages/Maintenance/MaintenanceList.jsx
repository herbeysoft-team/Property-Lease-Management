import { useState, useCallback } from 'react';
import {
  Box, Typography, Table, TableHead, TableBody, TableRow, TableCell,
  Button, TextField, Select, MenuItem, FormControl, InputLabel, InputAdornment,
  Alert, Skeleton, Dialog, DialogTitle, DialogContent, DialogActions, Grid,
  IconButton, Tooltip,
} from '@mui/material';
import { Search, Add, Edit, Delete } from '@mui/icons-material';
import { alpha } from '@mui/material/styles';
import { maintenanceAPI } from '../../api';
import { usePaginatedApi } from '../../hooks/useApi';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusChip } from '../../components/common/StatusChip';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { formatDate, formatNaira, getErrorMessage, PRIORITY_CONFIG } from '../../utils';
import { useToast } from '../../context/ToastContext';

const FORM_INIT = { title: '', description: '', site: '', priority: 'normal', cost: '' };

export default function MaintenanceList() {
  const { success, error: showError } = useToast();

  const { data: requests, loading, error, refetch, updateParams } = usePaginatedApi(
    useCallback((p) => maintenanceAPI.list(p), [])
  );

  const [search, setSearch]         = useState('');
  const [status, setStatus]         = useState('');
  const [priority, setPriority]     = useState('');
  const [open, setOpen]             = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [delTarget, setDelTarget]   = useState(null);
  const [form, setForm]             = useState(FORM_INIT);
  const [saving, setSaving]         = useState(false);
  const [deleting, setDeleting]     = useState(false);

  const applyFilters = (overrides) => updateParams({ search, status, priority, ...overrides });

  const openCreate = () => { setEditTarget(null); setForm(FORM_INIT); setOpen(true); };
  const openEdit   = (req) => { setEditTarget(req); setForm({ title: req.title, description: req.description, site: req.site, priority: req.priority, cost: req.cost || '', status: req.status }); setOpen(true); };

  const handleSave = async () => {
    if (!form.title || !form.description || !form.site) { showError('Title, description and site are required'); return; }
    setSaving(true);
    try {
      if (editTarget) {
        await maintenanceAPI.update(editTarget.id, form);
        success('Request updated');
      } else {
        await maintenanceAPI.create({ ...form, cost: form.cost ? parseFloat(form.cost) : undefined });
        success('Request created');
      }
      setOpen(false);
      refetch();
    } catch (err) { showError(getErrorMessage(err)); }
    finally { setSaving(false); }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await maintenanceAPI.delete(delTarget);
      success('Request deleted');
      setDelTarget(null);
      refetch();
    } catch (err) { showError(getErrorMessage(err)); }
    finally { setDeleting(false); }
  };

  return (
    <Box>
      <PageHeader
        title="Maintenance Requests"
        subtitle="Track and manage property maintenance across all sites"
        breadcrumbs={[{ label: 'Dashboard', href: '/' }, { label: 'Maintenance' }]}
        action={openCreate}
        actionLabel="New Request"
      />

      <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap' }}>
        <TextField
          placeholder="Search title, site…"
          value={search}
          onChange={(e) => { setSearch(e.target.value); applyFilters({ search: e.target.value }); }}
          sx={{ flex: 1, minWidth: 200 }}
          InputProps={{ startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 18, color: 'text.disabled' }} /></InputAdornment> }}
        />
        <FormControl sx={{ minWidth: 140 }} size="small">
          <InputLabel>Status</InputLabel>
          <Select value={status} label="Status" onChange={(e) => { setStatus(e.target.value); applyFilters({ status: e.target.value }); }}>
            <MenuItem value="">All</MenuItem>
            <MenuItem value="pending">Pending</MenuItem>
            <MenuItem value="in_progress">In Progress</MenuItem>
            <MenuItem value="resolved">Resolved</MenuItem>
          </Select>
        </FormControl>
        <FormControl sx={{ minWidth: 140 }} size="small">
          <InputLabel>Priority</InputLabel>
          <Select value={priority} label="Priority" onChange={(e) => { setPriority(e.target.value); applyFilters({ priority: e.target.value }); }}>
            <MenuItem value="">All</MenuItem>
            {Object.entries(PRIORITY_CONFIG).map(([val, cfg]) => <MenuItem key={val} value={val}>{cfg.label}</MenuItem>)}
          </Select>
        </FormControl>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <Box sx={{ borderRadius: 2, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', overflow: 'hidden' }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Ref</TableCell>
              <TableCell>Title</TableCell>
              <TableCell>Site</TableCell>
              <TableCell align="center">Priority</TableCell>
              <TableCell>Cost</TableCell>
              <TableCell align="center">Status</TableCell>
              <TableCell>Created</TableCell>
              <TableCell align="center">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading
              ? Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 8 }).map((_, j) => <TableCell key={j}><Skeleton height={20} sx={{ bgcolor: 'rgba(255,255,255,0.04)' }} /></TableCell>)}
                  </TableRow>
                ))
              : requests?.map((req) => {
                  const priCfg = PRIORITY_CONFIG[req.priority];
                  return (
                    <TableRow key={req.id} sx={{ bgcolor: req.priority === 'urgent' ? alpha('#EF4444', 0.03) : 'transparent' }}>
                      <TableCell sx={{ fontFamily: '"Syne", sans-serif', fontSize: '0.75rem', color: 'text.secondary', fontWeight: 600 }}>{req.refId || '—'}</TableCell>
                      <TableCell>
                        <Typography sx={{ fontSize: '0.85rem', fontWeight: 600, color: 'text.primary' }}>{req.title}</Typography>
                        <Typography variant="body2" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 240 }}>{req.description}</Typography>
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.82rem' }}>{req.site}</TableCell>
                      <TableCell align="center">
                        <Box sx={{ display: 'inline-flex', px: 1, py: 0.25, borderRadius: 1, bgcolor: alpha(priCfg.color, 0.12), color: priCfg.color, fontSize: '0.65rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                          {priCfg.label}
                        </Box>
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.82rem' }}>{req.cost ? formatNaira(req.cost) : '—'}</TableCell>
                      <TableCell align="center"><StatusChip status={req.status} /></TableCell>
                      <TableCell sx={{ fontSize: '0.78rem', color: 'text.secondary' }}>{formatDate(req.createdAt)}</TableCell>
                      <TableCell align="center">
                        <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'center' }}>
                          <Tooltip title="Edit">
                            <IconButton size="small" onClick={() => openEdit(req)}><Edit fontSize="small" /></IconButton>
                          </Tooltip>
                          <Tooltip title="Delete">
                            <IconButton size="small" onClick={() => setDelTarget(req.id)} sx={{ color: 'error.light' }}><Delete fontSize="small" /></IconButton>
                          </Tooltip>
                        </Box>
                      </TableCell>
                    </TableRow>
                  );
                })
            }
            {!loading && requests?.length === 0 && (
              <TableRow><TableCell colSpan={8} align="center" sx={{ py: 4, color: 'text.secondary' }}>No maintenance requests found</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </Box>

      {/* Create / Edit Dialog */}
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editTarget ? 'Edit Request' : 'New Maintenance Request'}</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          <Grid container spacing={2}>
            <Grid item xs={12}><TextField label="Title *" fullWidth value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} /></Grid>
            <Grid item xs={12}><TextField label="Site *" placeholder="e.g. Sapphire Towers, Victoria Island" fullWidth value={form.site} onChange={(e) => setForm((p) => ({ ...p, site: e.target.value }))} /></Grid>
            <Grid item xs={6}>
              <FormControl fullWidth size="small">
                <InputLabel>Priority</InputLabel>
                <Select value={form.priority} label="Priority" onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))}>
                  {Object.entries(PRIORITY_CONFIG).map(([val, cfg]) => <MenuItem key={val} value={val}>{cfg.label}</MenuItem>)}
                </Select>
              </FormControl>
            </Grid>
            {editTarget && (
              <Grid item xs={6}>
                <FormControl fullWidth size="small">
                  <InputLabel>Status</InputLabel>
                  <Select value={form.status || 'pending'} label="Status" onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}>
                    <MenuItem value="pending">Pending</MenuItem>
                    <MenuItem value="in_progress">In Progress</MenuItem>
                    <MenuItem value="resolved">Resolved</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
            )}
            <Grid item xs={editTarget ? 12 : 6}><TextField label="Estimated Cost (₦)" type="number" fullWidth value={form.cost} onChange={(e) => setForm((p) => ({ ...p, cost: e.target.value }))} /></Grid>
            <Grid item xs={12}><TextField label="Description *" multiline rows={3} fullWidth value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} /></Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button onClick={() => setOpen(false)} variant="outlined" disabled={saving}>Cancel</Button>
          <Button onClick={handleSave} variant="contained" disabled={saving}>{saving ? 'Saving…' : editTarget ? 'Update' : 'Create'}</Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog open={!!delTarget} onClose={() => setDelTarget(null)} onConfirm={handleDelete} title="Delete Request" message="Delete this maintenance request?" loading={deleting} />
    </Box>
  );
}