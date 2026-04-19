import { useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box, Grid, Typography, Button, Divider, Table, TableHead, TableBody,
  TableRow, TableCell, Skeleton, Alert, Dialog, DialogTitle, DialogContent,
  DialogActions, TextField, FormControl, InputLabel, Select, MenuItem,
  Tabs, Tab, IconButton, Tooltip,
  duration,
} from '@mui/material';
import { Edit, Delete, Receipt, Description, ReceiptLong } from '@mui/icons-material';
import { leaseAPI, paymentAPI, invoiceAPI } from '../../api';
import { useApi } from '../../hooks/useApi';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/common/StatCard';
import { StatusChip } from '../../components/common/StatusChip';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { ReceiptSlip } from '../../components/common/ReceiptSlip';
import { formatNaira, formatDate, daysUntil, getErrorMessage } from '../../utils';
import { useToast } from '../../context/ToastContext';

export default function LeaseDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { success, error: showError } = useToast();

  const fetchFn = useCallback(() => leaseAPI.get(id), [id]);
  const { data: lease, loading, error, refetch } = useApi(fetchFn, [id]);

  const [tab, setTab]           = useState(0);
  const [editOpen, setEditOpen] = useState(false);
  const [delOpen, setDelOpen]   = useState(false);
  const [payOpen, setPayOpen]   = useState(false);
  const [invOpen, setInvOpen]   = useState(false);
  const [editForm, setEditForm] = useState({});
  const [payForm, setPayForm]   = useState({ amount: '', category: 'rent', description: '', dateIssued: '', status: 'cleared', startDate:'', endDate: '' });
  const [invForm, setInvForm]   = useState({ amount: '', dueDate: '', notes: '' });
  const [saving, setSaving]     = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Receipt / invoice slip state
  const [slipOpen, setSlipOpen]   = useState(false);
  const [slipData, setSlipData]   = useState(null);
  const [slipType, setSlipType]   = useState('payment');
  const [loadingSlip, setLoadingSlip] = useState(null);

  const openEdit = () => {
    setEditForm({ status: lease.status, rentAmount: lease.rentAmount, paymentFrequency: lease.paymentFrequency, notes: lease.notes || '' });
    setEditOpen(true);
  };

  const handleEdit = async () => {
    setSaving(true);
    try {
      await leaseAPI.update(id, editForm);
      success('Lease updated');
      setEditOpen(false);
      refetch();
    } catch (err) { showError(getErrorMessage(err)); }
    finally { setSaving(false); }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await leaseAPI.delete(id);
      success('Lease deleted');
      navigate('/leases');
    } catch (err) { showError(getErrorMessage(err)); setDeleting(false); }
  };

  const handlePayment = async () => {
    if (!payForm.amount || !payForm.category) { showError('Amount and category are required'); return; }
    setSaving(true);
    try {
      await paymentAPI.create({ ...payForm, leaseId: id, amount: parseFloat(payForm.amount) });
      success('Payment recorded');
      setPayOpen(false);
      setPayForm({ amount: '', category: 'rent', description: '', dateIssued: '', status: 'cleared', startDate:'', endDate: '' });
      refetch();
    } catch (err) { showError(getErrorMessage(err)); }
    finally { setSaving(false); }
  };

  const handleInvoice = async () => {
    if (!invForm.amount || !invForm.dueDate) { showError('Amount and due date are required'); return; }
    setSaving(true);
    try {
      await invoiceAPI.create({ ...invForm, leaseId: id, amount: parseFloat(invForm.amount) });
      success('Invoice created');
      setInvOpen(false);
      setInvForm({ amount: '', dueDate: '', notes: '' });
      refetch();
    } catch (err) { showError(getErrorMessage(err)); }
    finally { setSaving(false); }
  };

  // Open payment receipt slip
  const handleViewReceipt = async (payment) => {
    setLoadingSlip(payment.id);
    setSlipType('payment');
    try {
      const res = await paymentAPI.receipt(payment.id);
      const r   = res.data.data;
      setSlipData({
        receiptNo:     r.receiptNo,
        transactionId: r.transactionId,
        dateIssued:    r.dateIssued,
        amount:        r.amount,
        category:      r.category,
        description:   r.description,
        status:        r.status,
        lease: {
          referenceNo: r.leasePeriod?.referenceNo,
          start: r.leasePeriod?.start,
          end: r.leasePeriod?.end,
          duration: r.duration,
          tenant: { firstName: r.tenant?.name?.split(' ')[0] || '', lastName: r.tenant?.name?.split(' ').slice(1).join(' ') || '' },
          unit: { identifier: r.unit, property: { name: r.property } },
        },
      });
    } catch {
      setSlipData({ ...payment, lease }); // fallback: use row + parent lease
    } finally {
      setLoadingSlip(null);
      setSlipOpen(true);
    }
  };

  // Open invoice slip
  const handleViewInvoiceSlip = (inv) => {
    setSlipType('invoice');
    setSlipData({
      invoiceNo: inv.invoiceNo,
      createdAt: inv.createdAt,
      dueDate:   inv.dueDate,
      amount:    inv.amount,
      status:    inv.status,
      notes:     inv.notes,
      lease: {
        referenceNo: lease?.referenceNo,
        tenant:      lease?.tenant,
        unit:        lease?.unit,
        start: lease?.start,
          end: lease?.end,
   
      },
    });
    setSlipOpen(true);
  };

  if (loading) return <Skeleton variant="rectangular" height={300} sx={{ borderRadius: 2, bgcolor: 'rgba(255,255,255,0.04)' }} />;
  if (error) return <Alert severity="error">{error}</Alert>;
  if (!lease) return null;

  const days = daysUntil(lease.endDate);

  return (
    <Box>
      <PageHeader
        title={lease.referenceNo}
        subtitle={`${lease.tenant?.firstName} ${lease.tenant?.lastName} · ${lease.unit?.property?.name} · ${lease.unit?.identifier}`}
        breadcrumbs={[{ label: 'Dashboard', href: '/' }, { label: 'Leases', href: '/leases' }, { label: lease.referenceNo }]}
      />

      <Box sx={{ display: 'flex', gap: 1.5, mb: 3, flexWrap: 'wrap' }}>
        <Button variant="outlined" size="small" startIcon={<Receipt sx={{ fontSize: '15px !important' }} />} onClick={() => setPayOpen(true)}>Record Payment</Button>
        <Button variant="outlined" size="small" startIcon={<Description sx={{ fontSize: '15px !important' }} />} onClick={() => setInvOpen(true)}>Create Invoice</Button>
        <Button variant="outlined" size="small" startIcon={<Edit sx={{ fontSize: '15px !important' }} />} onClick={openEdit}>Edit</Button>
        <Button variant="outlined" color="error" size="small" startIcon={<Delete sx={{ fontSize: '15px !important' }} />} onClick={() => setDelOpen(true)}>Delete</Button>
      </Box>

      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        <Grid item xs={6} sm={3}><StatCard label="Rent Amount"   value={formatNaira(lease.rentAmount, true)} color="#22A34C" /></Grid>
        <Grid item xs={6} sm={3}><StatCard label="Frequency"     value={lease.paymentFrequency}              color="#38BDF8" /></Grid>
        <Grid item xs={6} sm={3}><StatCard label="Days Remaining" value={days < 0 ? 'Expired' : `${days}d`}  color={days < 0 ? '#EF4444' : days <= 30 ? '#F59E0B' : '#22A34C'} /></Grid>
        <Grid item xs={6} sm={3}><StatCard label="Status"        value={<StatusChip status={lease.status} size="md" />} /></Grid>
      </Grid>

      {/* Lease info */}
      <Box sx={{ p: 3, borderRadius: 2, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', mb: 3 }}>
        <Grid container spacing={3}>
          {[
            ['Start Date', formatDate(lease.startDate)],
            ['End Date',   formatDate(lease.endDate)],
            ['Tenant',     `${lease.tenant?.firstName} ${lease.tenant?.lastName}`],
            ['Phone',      lease.tenant?.phone],
            ['Property',   lease.unit?.property?.name],
            ['Unit',       lease.unit?.identifier],
          ].map(([label, value]) => (
            <Grid item xs={6} sm={4} key={label}>
              <Typography variant="caption" color="text.disabled" sx={{ display: 'block', mb: 0.3 }}>{label}</Typography>
              <Typography sx={{ fontSize: '0.85rem', fontWeight: 500 }}>{value}</Typography>
            </Grid>
          ))}
          {lease.notes && (
            <Grid item xs={12}>
              <Divider sx={{ mb: 2 }} />
              <Typography variant="caption" color="text.disabled" sx={{ display: 'block', mb: 0.5 }}>Notes</Typography>
              <Typography variant="body2" color="text.secondary">{lease.notes}</Typography>
            </Grid>
          )}
        </Grid>
      </Box>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2, borderBottom: '1px solid', borderColor: 'divider', '& .MuiTab-root': { fontSize: '0.78rem', fontWeight: 600, minHeight: 42 } }}>
        <Tab label={`Payments (${lease.payments?.length || 0})`} />
        <Tab label={`Invoices (${lease.invoices?.length || 0})`} />
      </Tabs>

      {/* Payments tab */}
      {tab === 0 && (
        <Box sx={{ borderRadius: 2, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', overflow: 'hidden' }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Receipt No.</TableCell>
                <TableCell>Description</TableCell>
                <TableCell>Category</TableCell>
                <TableCell align="right">Amount</TableCell>
                <TableCell align="center">Status</TableCell>
                <TableCell>Date</TableCell>
                <TableCell align="center">Slip</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {lease.payments?.length === 0
                ? <TableRow><TableCell colSpan={7} align="center" sx={{ py: 4, color: 'text.secondary' }}>No payments recorded</TableCell></TableRow>
                : lease.payments?.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell sx={{ fontFamily: '"Syne", sans-serif', fontWeight: 700, fontSize: '0.8rem' }}>{p.receiptNo}</TableCell>
                      <TableCell sx={{ fontSize: '0.82rem' }}>{p.description || '—'}</TableCell>
                      <TableCell sx={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'text.secondary' }}>{p.category.replace('_', ' ')}</TableCell>
                      <TableCell align="right" sx={{ fontFamily: '"Syne", sans-serif', fontWeight: 700, fontSize: '0.85rem' }}>{formatNaira(p.amount)}</TableCell>
                      <TableCell align="center"><StatusChip status={p.status} /></TableCell>
                      <TableCell sx={{ fontSize: '0.78rem', color: 'text.secondary' }}>{formatDate(p.dateIssued)}</TableCell>
                      <TableCell align="center">
                        <Tooltip title="View / Print Receipt">
                          <IconButton
                            size="small"
                            onClick={() => handleViewReceipt(p)}
                            disabled={loadingSlip === p.id}
                            sx={{ color: '#7C3AED', '&:hover': { color: '#5B21B6', bgcolor: 'rgba(124,58,237,0.08)' } }}
                          >
                            <ReceiptLong fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  ))
              }
            </TableBody>
          </Table>
        </Box>
      )}

      {/* Invoices tab */}
      {tab === 1 && (
        <Box sx={{ borderRadius: 2, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', overflow: 'hidden' }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Invoice No.</TableCell>
                <TableCell align="right">Amount</TableCell>
                <TableCell>Due Date</TableCell>
                <TableCell align="center">Status</TableCell>
                <TableCell align="center">Slip</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {lease.invoices?.length === 0
                ? <TableRow><TableCell colSpan={5} align="center" sx={{ py: 4, color: 'text.secondary' }}>No invoices created</TableCell></TableRow>
                : lease.invoices?.map((inv) => (
                    <TableRow key={inv.id}>
                      <TableCell sx={{ fontFamily: '"Syne", sans-serif', fontWeight: 700, fontSize: '0.8rem' }}>{inv.invoiceNo}</TableCell>
                      <TableCell align="right" sx={{ fontFamily: '"Syne", sans-serif', fontWeight: 700, fontSize: '0.85rem' }}>{formatNaira(inv.amount)}</TableCell>
                      <TableCell sx={{ fontSize: '0.82rem', color: 'text.secondary' }}>{formatDate(inv.dueDate)}</TableCell>
                      <TableCell align="center"><StatusChip status={inv.status} /></TableCell>
                      <TableCell align="center">
                        <Tooltip title="View / Print Invoice Slip">
                          <IconButton
                            size="small"
                            onClick={() => handleViewInvoiceSlip(inv)}
                            sx={{ color: '#7C3AED', '&:hover': { color: '#5B21B6', bgcolor: 'rgba(124,58,237,0.08)' } }}
                          >
                            <ReceiptLong fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  ))
              }
            </TableBody>
          </Table>
        </Box>
      )}

      {/* Edit Dialog */}
      <Dialog open={editOpen} onClose={() => setEditOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Edit Lease</DialogTitle>
        <DialogContent sx={{ pt: '16px !important', display: 'flex', flexDirection: 'column', gap: 2 }}>
          <TextField label="Rent Amount (₦)" type="number" fullWidth value={editForm.rentAmount || ''} onChange={(e) => setEditForm((p) => ({ ...p, rentAmount: e.target.value }))} />
          <FormControl fullWidth size="small">
            <InputLabel>Frequency</InputLabel>
            <Select value={editForm.paymentFrequency || ''} label="Frequency" onChange={(e) => setEditForm((p) => ({ ...p, paymentFrequency: e.target.value }))}>
              {['One Year','Two Years','Three Years','Four Years', 'Five Years', 'Six Years', 'Seven Years', 'Eight Years', 'Nine Years', 'Ten Years', 'Eleven Years', 'Twelve Years', 'Thirteen Years', 'Fourteen Years', 'Fifteen Years'].map((f) => <MenuItem key={f} value={f} sx={{ textTransform: 'capitalize' }}>{f}</MenuItem>)}
            </Select>
          </FormControl>
          <FormControl fullWidth size="small">
            <InputLabel>Status</InputLabel>
            <Select value={editForm.status || ''} label="Status" onChange={(e) => setEditForm((p) => ({ ...p, status: e.target.value }))}>
              {['active','renewal_sent','terminated','expired'].map((s) => <MenuItem key={s} value={s} sx={{ textTransform: 'capitalize' }}>{s}</MenuItem>)}
            </Select>
          </FormControl>
          <TextField label="Notes" multiline rows={2} fullWidth value={editForm.notes || ''} onChange={(e) => setEditForm((p) => ({ ...p, notes: e.target.value }))} />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button onClick={() => setEditOpen(false)} variant="outlined" disabled={saving}>Cancel</Button>
          <Button onClick={handleEdit} variant="contained" disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
        </DialogActions>
      </Dialog>

      {/* Record Payment Dialog */}
      <Dialog open={payOpen} onClose={() => setPayOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Record Payment</DialogTitle>
        <DialogContent sx={{ pt: '16px !important', display: 'flex', flexDirection: 'column', gap: 2 }}>
          <TextField label="Amount (₦) *" type="number" fullWidth value={payForm.amount} onChange={(e) => setPayForm((p) => ({ ...p, amount: e.target.value }))} />
          <FormControl fullWidth size="small">
            <InputLabel>Category *</InputLabel>
            <Select value={payForm.category} label="Category *" onChange={(e) => setPayForm((p) => ({ ...p, category: e.target.value }))}>
              {['rent','service_charge','maintenance','security_levy','other'].map((c) => <MenuItem key={c} value={c} sx={{ textTransform: 'capitalize' }}>{c.replace('_',' ')}</MenuItem>)}
            </Select>
          </FormControl>
          <FormControl fullWidth size="small">
            <InputLabel>Status</InputLabel>
            <Select value={payForm.status} label="Status" onChange={(e) => setPayForm((p) => ({ ...p, status: e.target.value }))}>
              {['cleared','pending','arrears','overdue'].map((s) => <MenuItem key={s} value={s} sx={{ textTransform: 'capitalize' }}>{s}</MenuItem>)}
            </Select>
          </FormControl>
          <TextField label="Date" type="date" fullWidth InputLabelProps={{ shrink: true }} value={payForm.dateIssued} onChange={(e) => setPayForm((p) => ({ ...p, dateIssued: e.target.value }))} />
          <TextField label="Description" fullWidth value={payForm.description} onChange={(e) => setPayForm((p) => ({ ...p, description: e.target.value }))} />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button onClick={() => setPayOpen(false)} variant="outlined" disabled={saving}>Cancel</Button>
          <Button onClick={handlePayment} variant="contained" disabled={saving}>{saving ? 'Recording…' : 'Record'}</Button>
        </DialogActions>
      </Dialog>

      {/* Create Invoice Dialog */}
      <Dialog open={invOpen} onClose={() => setInvOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Create Invoice</DialogTitle>
        <DialogContent sx={{ pt: '16px !important', display: 'flex', flexDirection: 'column', gap: 2 }}>
          <TextField label="Amount (₦) *" type="number" fullWidth value={invForm.amount} onChange={(e) => setInvForm((p) => ({ ...p, amount: e.target.value }))} />
          <TextField label="Due Date *" type="date" fullWidth InputLabelProps={{ shrink: true }} value={invForm.dueDate} onChange={(e) => setInvForm((p) => ({ ...p, dueDate: e.target.value }))} />
          <TextField label="Notes" multiline rows={2} fullWidth value={invForm.notes} onChange={(e) => setInvForm((p) => ({ ...p, notes: e.target.value }))} />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button onClick={() => setInvOpen(false)} variant="outlined" disabled={saving}>Cancel</Button>
          <Button onClick={handleInvoice} variant="contained" disabled={saving}>{saving ? 'Creating…' : 'Create'}</Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog open={delOpen} onClose={() => setDelOpen(false)} onConfirm={handleDelete} title="Delete Lease" message={`Delete lease ${lease.referenceNo}? The unit will be marked vacant.`} loading={deleting} />

      {/* Receipt / Invoice Slip */}
      <ReceiptSlip
        open={slipOpen}
        onClose={() => { setSlipOpen(false); setSlipData(null); }}
        type={slipType}
        data={slipData}
      />
    </Box>
  );
}