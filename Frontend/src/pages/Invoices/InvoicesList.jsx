import { useState, useCallback } from 'react';
import {
  Box, Typography, Table, TableHead, TableBody, TableRow, TableCell,
  Button, Select, MenuItem, FormControl, InputLabel, Alert, Skeleton,
  IconButton, Tooltip,
} from '@mui/material';
import { CheckCircle, Delete, ReceiptLong } from '@mui/icons-material';
import { alpha } from '@mui/material/styles';
import { invoiceAPI } from '../../api';
import { usePaginatedApi } from '../../hooks/useApi';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusChip } from '../../components/common/StatusChip';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { ReceiptSlip } from '../../components/common/ReceiptSlip';
import { formatNaira, formatDate, daysUntil, getErrorMessage } from '../../utils';
import { useToast } from '../../context/ToastContext';

export default function InvoicesList() {
  const { success, error: showError } = useToast();

  const { data: invoices, loading, error, refetch, updateParams } = usePaginatedApi(
    useCallback((p) => invoiceAPI.list(p), [])
  );

  const [status, setStatus]         = useState('');
  const [delTarget, setDelTarget]   = useState(null);
  const [actionId, setActionId]     = useState(null);
  const [working, setWorking]       = useState(false);
  const [slipData, setSlipData]     = useState(null);
  const [slipOpen, setSlipOpen]     = useState(false);

  const handleStatusFilter = (v) => { setStatus(v); updateParams({ status: v }); };

  const handleMarkPaid = async (id) => {
    setActionId(id);
    try {
      await invoiceAPI.markPaid(id);
      success('Invoice marked as paid');
      refetch();
    } catch (err) { showError(getErrorMessage(err)); }
    finally { setActionId(null); }
  };

  const handleDelete = async () => {
    setWorking(true);
    try {
      await invoiceAPI.delete(delTarget);
      success('Invoice deleted');
      setDelTarget(null);
      refetch();
    } catch (err) { showError(getErrorMessage(err)); }
    finally { setWorking(false); }
  };

  const handleViewSlip = (inv) => {
    console.log(inv)
    // Shape invoice into ReceiptSlip-compatible data
    setSlipData({
      invoiceNo:  inv.invoiceNo,
      createdAt:  inv.createdAt,
      dueDate:    inv.dueDate,
      amount:     inv.amount,
      status:     inv.status,
      notes:      inv.notes,
      // nest tenant + unit inside a fake lease property
      lease: {
        referenceNo: inv.lease?.referenceNo,
        tenant:      inv.lease?.tenant,
        unit:        inv.lease?.unit,
      },
    });
    setSlipOpen(true);
  };

  return (
    <Box>
      <PageHeader
        title="Invoices"
        subtitle="Track and manage all issued invoices across leases"
        breadcrumbs={[{ label: 'Dashboard', href: '/' }, { label: 'Invoices' }]}
      />

      <Box sx={{ display: 'flex', gap: 2, mb: 3 }}>
        <FormControl sx={{ minWidth: 160 }} size="small">
          <InputLabel>Status</InputLabel>
          <Select value={status} label="Status" onChange={(e) => handleStatusFilter(e.target.value)}>
            <MenuItem value="">All</MenuItem>
            {['pending','paid','overdue','cancelled'].map((s) => <MenuItem key={s} value={s} sx={{ textTransform: 'capitalize' }}>{s}</MenuItem>)}
          </Select>
        </FormControl>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <Box sx={{ borderRadius: 2, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', overflow: 'hidden' }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Invoice No.</TableCell>
              <TableCell>Tenant</TableCell>
              <TableCell>Property / Unit</TableCell>
              <TableCell align="right">Amount</TableCell>
              <TableCell>Due Date</TableCell>
              <TableCell align="center">Status</TableCell>
              <TableCell align="center">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading
              ? Array.from({ length: 6 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 7 }).map((_, j) => <TableCell key={j}><Skeleton height={20} sx={{ bgcolor: 'rgba(255,255,255,0.04)' }} /></TableCell>)}
                  </TableRow>
                ))
              : invoices?.map((inv) => {
                  const days = daysUntil(inv.dueDate);
                  const isOverdue = inv.status === 'pending' && days < 0;
                  return (
                    <TableRow key={inv.id} sx={{ bgcolor: isOverdue ? alpha('#EF4444', 0.03) : 'transparent' }}>
                      <TableCell sx={{ fontFamily: '"Syne", sans-serif', fontWeight: 700, fontSize: '0.8rem', color: 'primary.light' }}>{inv.invoiceNo}</TableCell>
                      <TableCell>
                        <Typography sx={{ fontSize: '0.83rem', fontWeight: 500 }}>{inv.lease?.tenant?.firstName} {inv.lease?.tenant?.lastName}</Typography>
                        <Typography variant="body2">{inv.lease?.referenceNo}</Typography>
                      </TableCell>
                      <TableCell>
                        <Typography sx={{ fontSize: '0.82rem' }}>{inv.lease?.unit?.property?.name}</Typography>
                        <Typography variant="body2">{inv.lease?.unit?.identifier}</Typography>
                      </TableCell>
                      <TableCell align="right" sx={{ fontFamily: '"Syne", sans-serif', fontWeight: 700, fontSize: '0.85rem' }}>{formatNaira(inv.amount)}</TableCell>
                      <TableCell>
                        <Typography sx={{ fontSize: '0.8rem', color: isOverdue ? 'error.main' : 'text.secondary', fontWeight: isOverdue ? 700 : 400 }}>
                          {formatDate(inv.dueDate)}
                        </Typography>
                        {isOverdue && <Typography sx={{ fontSize: '0.68rem', color: 'error.main' }}>{Math.abs(days)}d overdue</Typography>}
                      </TableCell>
                      <TableCell align="center"><StatusChip status={isOverdue ? 'overdue' : inv.status} /></TableCell>
                      <TableCell align="center">
                        <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'center' }}>
                          {/* View Invoice Slip */}
                          <Tooltip title="View / Print Invoice Slip">
                            <IconButton size="small" onClick={() => handleViewSlip(inv)} sx={{ color: '#7C3AED', '&:hover': { color: '#5B21B6', bgcolor: 'rgba(124,58,237,0.08)' } }}>
                              <ReceiptLong fontSize="small" />
                            </IconButton>
                          </Tooltip>

                          {/* Mark Paid */}
                          {inv.status === 'pending' && (
                            <Tooltip title="Mark Paid">
                              <IconButton size="small" onClick={() => handleMarkPaid(inv.id)} disabled={actionId === inv.id} sx={{ color: '#22A34C' }}>
                                <CheckCircle fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          )}

                          {/* Delete */}
                          <Tooltip title="Delete">
                            <IconButton size="small" onClick={() => setDelTarget(inv.id)} sx={{ color: 'error.light' }}>
                              <Delete fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </Box>
                      </TableCell>
                    </TableRow>
                  );
                })
            }
            {!loading && invoices?.length === 0 && (
              <TableRow><TableCell colSpan={7} align="center" sx={{ py: 4, color: 'text.secondary' }}>No invoices found</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </Box>

      <ConfirmDialog open={!!delTarget} onClose={() => setDelTarget(null)} onConfirm={handleDelete} title="Delete Invoice" message="Delete this invoice? This cannot be undone." loading={working} />

      {/* Invoice slip */}
      <ReceiptSlip
        open={slipOpen}
        onClose={() => { setSlipOpen(false); setSlipData(null); }}
        type="invoice"
        data={slipData}
      />
    </Box>
  );
}