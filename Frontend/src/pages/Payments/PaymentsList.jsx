import { useState, useCallback } from 'react';
import {
  Box, Typography, Table, TableHead, TableBody, TableRow, TableCell,
  TextField, Select, MenuItem, FormControl, InputLabel, InputAdornment,
  Alert, Skeleton, IconButton, Tooltip, Grid,
} from '@mui/material';
import { Search, ReceiptLong, AccountBalance, TrendingDown, Warning } from '@mui/icons-material';
import { paymentAPI } from '../../api';
import { usePaginatedApi } from '../../hooks/useApi';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/common/StatCard';
import { StatusChip } from '../../components/common/StatusChip';
import { ReceiptSlip } from '../../components/common/ReceiptSlip';
import { formatNaira, formatDate } from '../../utils';

export default function PaymentsList() {
  const { data: payments, loading, error, updateParams } = usePaginatedApi(
    useCallback((p) => paymentAPI.list(p), [])
  );

  const [search, setSearch]           = useState('');
  const [status, setStatus]           = useState('');
  const [category, setCategory]       = useState('');
  const [receiptData, setReceiptData] = useState(null);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [loadingId, setLoadingId]     = useState(null);

  const applyFilters = (o) => updateParams({ search, status, category, ...o });

  const handleViewReceipt = async (payment) => {
    setLoadingId(payment.id);
    try {
      const res = await paymentAPI.receipt(payment.id);
      const r   = res.data.data;
      // Reshape receipt endpoint response → ReceiptSlip shape
      setReceiptData({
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
          tenant: {
            firstName: r.tenant?.name?.split(' ')[0] || '',
            lastName:  r.tenant?.name?.split(' ').slice(1).join(' ') || '',
          },
          unit: { identifier: r.unit, property: { name: r.property } },
        },
      });
    } catch {
      setReceiptData(payment); // fallback to row data
    } finally {
      setLoadingId(null);
      setReceiptOpen(true);
    }
  };

  const cleared = payments?.filter((p) => p.status === 'cleared').reduce((s, p) => s + parseFloat(p.amount), 0) || 0;
  const arrears = payments?.filter((p) => ['arrears', 'overdue'].includes(p.status)).reduce((s, p) => s + parseFloat(p.amount), 0) || 0;

  return (
    <Box>
      <PageHeader
        title="Financial Ledger"
        subtitle="Official record — comprehensive audit trail of all transactions"
        breadcrumbs={[{ label: 'Dashboard', href: '/' }, { label: 'Payments' }]}
      />

      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        <Grid item xs={6} sm={4}><StatCard label="Cleared"          value={formatNaira(cleared, true)} icon={AccountBalance} color="#22A34C" /></Grid>
        <Grid item xs={6} sm={4}><StatCard label="Arrears / Overdue" value={formatNaira(arrears, true)} icon={TrendingDown}   color="#EF4444" /></Grid>
        <Grid item xs={12} sm={4}><StatCard label="Total Records"    value={payments?.length || 0}       icon={Warning}        color="#38BDF8" /></Grid>
      </Grid>

      <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap' }}>
        <TextField
          placeholder="Search receipt, tenant…"
          value={search}
          onChange={(e) => { setSearch(e.target.value); applyFilters({ search: e.target.value }); }}
          sx={{ flex: 1, minWidth: 220 }}
          InputProps={{ startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 18, color: 'text.disabled' }} /></InputAdornment> }}
        />
        <FormControl sx={{ minWidth: 150 }} size="small">
          <InputLabel>Status</InputLabel>
          <Select value={status} label="Status" onChange={(e) => { setStatus(e.target.value); applyFilters({ status: e.target.value }); }}>
            <MenuItem value="">All</MenuItem>
            {['cleared','pending','arrears','overdue'].map((s) => <MenuItem key={s} value={s} sx={{ textTransform: 'capitalize' }}>{s}</MenuItem>)}
          </Select>
        </FormControl>
        <FormControl sx={{ minWidth: 160 }} size="small">
          <InputLabel>Category</InputLabel>
          <Select value={category} label="Category" onChange={(e) => { setCategory(e.target.value); applyFilters({ category: e.target.value }); }}>
            <MenuItem value="">All</MenuItem>
            {['rent','service_charge','maintenance','security_levy','other'].map((c) => <MenuItem key={c} value={c} sx={{ textTransform: 'capitalize' }}>{c.replace('_',' ')}</MenuItem>)}
          </Select>
        </FormControl>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <Box sx={{ borderRadius: 2, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', overflow: 'hidden' }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Receipt No.</TableCell>
              <TableCell>Tenant</TableCell>
              <TableCell>Property / Unit</TableCell>
              <TableCell>Category</TableCell>
              <TableCell>Description</TableCell>
              <TableCell align="right">Amount</TableCell>
              <TableCell align="center">Status</TableCell>
              <TableCell>Date</TableCell>
              <TableCell align="center">Slip</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading
              ? Array.from({ length: 8 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 9 }).map((_, j) => <TableCell key={j}><Skeleton height={20} sx={{ bgcolor: 'rgba(255,255,255,0.04)' }} /></TableCell>)}
                  </TableRow>
                ))
              : payments?.map((payment) => (
                  <TableRow key={payment.id}>
                    <TableCell sx={{ fontFamily: '"Syne", sans-serif', fontWeight: 700, fontSize: '0.78rem', color: 'primary.light' }}>{payment.receiptNo}</TableCell>
                    <TableCell>
                      <Typography sx={{ fontSize: '0.82rem', fontWeight: 500 }}>{payment.lease?.tenant?.firstName} {payment.lease?.tenant?.lastName}</Typography>
                      <Typography variant="body2">{payment.lease?.referenceNo}</Typography>
                    </TableCell>
                    <TableCell>
                      <Typography sx={{ fontSize: '0.8rem' }}>{payment.lease?.unit?.property?.name}</Typography>
                      <Typography variant="body2">{payment.lease?.unit?.identifier}</Typography>
                    </TableCell>
                    <TableCell>
                      <Typography sx={{ fontSize: '0.7rem', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'text.secondary' }}>
                        {payment.category.replace('_', ' ')}
                      </Typography>
                    </TableCell>
                    <TableCell sx={{ maxWidth: 200 }}>
                      <Typography sx={{ fontSize: '0.8rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 180 }}>
                        {payment.description || '—'}
                      </Typography>
                    </TableCell>
                    <TableCell align="right" sx={{ fontFamily: '"Syne", sans-serif', fontWeight: 700, fontSize: '0.85rem', color: 'text.primary', whiteSpace: 'nowrap' }}>
                      {formatNaira(payment.amount)}
                    </TableCell>
                    <TableCell align="center"><StatusChip status={payment.status} /></TableCell>
                    <TableCell sx={{ fontSize: '0.78rem', color: 'text.secondary', whiteSpace: 'nowrap' }}>{formatDate(payment.dateIssued)}</TableCell>
                    <TableCell align="center">
                      <Tooltip title="View / Print Receipt">
                        <IconButton
                          size="small"
                          onClick={() => handleViewReceipt(payment)}
                          disabled={loadingId === payment.id}
                          sx={{ color: '#7C3AED', '&:hover': { color: '#5B21B6', bgcolor: 'rgba(124,58,237,0.08)' } }}
                        >
                          <ReceiptLong fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))
            }
            {!loading && payments?.length === 0 && (
              <TableRow><TableCell colSpan={9} align="center" sx={{ py: 4, color: 'text.secondary' }}>No payments found</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </Box>

      <ReceiptSlip
        open={receiptOpen}
        onClose={() => { setReceiptOpen(false); setReceiptData(null); }}
        type="payment"
        data={receiptData}
      />
    </Box>
  );
}