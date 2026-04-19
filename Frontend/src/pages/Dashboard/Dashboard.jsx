import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Grid, Typography, Button, Divider, LinearProgress,
  Table, TableBody, TableCell, TableHead, TableRow, Skeleton, Alert,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  Apartment, People, Description, TrendingUp, Warning,
  Build, ArrowForward, ArrowUpward, ArrowDownward,
} from '@mui/icons-material';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts';
import { dashboardAPI } from '../../api';
import { useApi } from '../../hooks/useApi';
import { StatCard } from '../../components/common/StatCard';
import { StatusChip } from '../../components/common/StatusChip';
import { formatNaira, formatDate, daysUntil, occupancyColor } from '../../utils';

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <Box sx={{ bgcolor: '#1E3048', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 1.5, p: 1.5 }}>
      <Typography sx={{ fontSize: '0.72rem', color: '#64748B', mb: 0.5 }}>{label}</Typography>
      <Typography sx={{ fontSize: '0.88rem', fontWeight: 700, color: '#fff' }}>
        {formatNaira(payload[0]?.value)}
      </Typography>
    </Box>
  );
};

export default function Dashboard() {
  const navigate = useNavigate();

  const overviewFn    = useCallback(() => dashboardAPI.overview(), []);
  const financialFn   = useCallback(() => dashboardAPI.financialSummary(new Date().getFullYear()), []);

  const { data: overview, loading: ol, error: oe }  = useApi(overviewFn, []);
  const { data: financial, loading: fl }             = useApi(financialFn, []);

  const p   = overview?.portfolio;
  const rev = overview?.revenue;

  const chartData = financial?.monthly?.map((m) => ({
    month: m.monthName,
    revenue: m.total,
  })) || [];

  if (oe) return <Alert severity="error">{oe}</Alert>;

  return (
    <Box>
      {/* Header */}
      <Box sx={{ mb: 3 }}>
        <Typography variant="overline" color="primary.main">Institutional Oversight</Typography>
        <Box sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 2 }}>
          <Typography variant="h3">Command & Control Center</Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, px: 1.5, py: 0.75, border: '1px solid', borderColor: 'divider', borderRadius: 1 }}>
            <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: '#22A34C', boxShadow: '0 0 8px #22A34C' }} />
            <Typography sx={{ fontSize: '0.65rem', fontWeight: 700, letterSpacing: '0.1em', color: '#22A34C' }}>SYSTEM OPERATIONAL</Typography>
          </Box>
        </Box>
      </Box>

      <Grid container spacing={2.5}>
        {/* Revenue hero card */}
        <Grid item xs={12} md={7}>
          <Box sx={{
            p: 3, borderRadius: 2, height: '100%',
            background: 'linear-gradient(135deg, #0D2A1A 0%, #1B6B3A 50%, #0D2A1A 100%)',
            border: '1px solid rgba(34,163,76,0.2)',
            position: 'relative', overflow: 'hidden',
          }}>
            <Box sx={{ position: 'absolute', inset: 0, opacity: 0.04,
              backgroundImage: 'linear-gradient(rgba(255,255,255,.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.5) 1px, transparent 1px)',
              backgroundSize: '32px 32px',
            }} />
            <Box sx={{ position: 'relative' }}>
              <Typography variant="subtitle1" sx={{ color: 'rgba(255,255,255,0.5)', mb: 2 }}>
                Consolidated Revenue
              </Typography>
              {ol ? (
                <Skeleton width={260} height={56} sx={{ bgcolor: 'rgba(255,255,255,0.08)' }} />
              ) : (
                <Typography sx={{ fontFamily: '"Syne", sans-serif', fontWeight: 800, fontSize: { xs: '2rem', sm: '2.6rem' }, color: '#fff', lineHeight: 1, mb: 1.5 }}>
                  {formatNaira(rev?.currentMonth)}
                </Typography>
              )}
              {rev && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Box sx={{
                    display: 'inline-flex', alignItems: 'center', gap: 0.5,
                    px: 1.25, py: 0.4, borderRadius: 1,
                    bgcolor: rev.changeDirection === 'up' ? 'rgba(34,163,76,0.2)' : 'rgba(239,68,68,0.2)',
                    color: rev.changeDirection === 'up' ? '#22A34C' : '#EF4444',
                    fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.06em',
                  }}>
                    {rev.changeDirection === 'up' ? <ArrowUpward sx={{ fontSize: 12 }} /> : <ArrowDownward sx={{ fontSize: 12 }} />}
                    {Math.abs(rev.changePercent)}% vs last month
                  </Box>
                </Box>
              )}
            </Box>
          </Box>
        </Grid>

        {/* Occupancy */}
        <Grid item xs={12} md={5}>
          <Box sx={{ p: 3, borderRadius: 2, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', height: '100%' }}>
            <Typography variant="subtitle1" color="text.secondary" sx={{ mb: 2 }}>Occupancy Rate</Typography>
            {ol ? (
              <Skeleton width={120} height={52} sx={{ bgcolor: 'rgba(255,255,255,0.06)' }} />
            ) : (
              <>
                <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 1, mb: 2 }}>
                  <Typography sx={{ fontFamily: '"Syne", sans-serif', fontWeight: 800, fontSize: '2.8rem', color: occupancyColor(p?.occupancyRate), lineHeight: 1 }}>
                    {p?.occupancyRate}%
                  </Typography>
                </Box>
                <LinearProgress variant="determinate" value={parseFloat(p?.occupancyRate || 0)} sx={{ mb: 1.5, height: 6 }} />
                <Typography variant="body2">
                  {p?.occupiedUnits} units leased across {p?.totalProperties} properties
                </Typography>
              </>
            )}
          </Box>
        </Grid>

        {/* KPI stats row */}
        <Grid item xs={6} sm={3}>
          <StatCard label="Active Assets" value={ol ? '—' : p?.totalProperties} sub={`${p?.totalUnits || 0} total units`} icon={Apartment} color="#38BDF8" loading={ol} />
        </Grid>
        <Grid item xs={6} sm={3}>
          <StatCard label="Active Tenants" value={ol ? '—' : p?.totalTenants} icon={People} color="#22A34C" loading={ol} />
        </Grid>
        <Grid item xs={6} sm={3}>
          <StatCard label="Active Leases" value={ol ? '—' : p?.totalActiveLeases} icon={Description} color="#F59E0B" loading={ol} />
        </Grid>
        <Grid item xs={6} sm={3}>
          <StatCard
            label="Arrears"
            value={ol ? '—' : formatNaira(overview?.arrears?.total, true)}
            sub={`${overview?.arrears?.count || 0} outstanding`}
            icon={TrendingUp}
            color="#EF4444"
            loading={ol}
          />
        </Grid>

        {/* Revenue chart */}
        <Grid item xs={12} md={7}>
          <Box sx={{ p: 3, borderRadius: 2, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}>
            <Typography variant="h6" sx={{ mb: 2.5 }}>Revenue Trend — {new Date().getFullYear()}</Typography>
            {fl ? (
              <Skeleton variant="rectangular" height={200} sx={{ bgcolor: 'rgba(255,255,255,0.04)', borderRadius: 1 }} />
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%"  stopColor="#22A34C" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#22A34C" stopOpacity={0}   />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                  <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={(v) => formatNaira(v, true)} tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} width={60} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="monotone" dataKey="revenue" stroke="#22A34C" strokeWidth={2} fill="url(#revenueGrad)" dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </Box>
        </Grid>

        {/* Expiring leases */}
        <Grid item xs={12} md={5}>
          <Box sx={{ p: 3, borderRadius: 2, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', height: '100%' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="h6">Expiring Leases</Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <Warning sx={{ fontSize: 14, color: 'warning.main' }} />
                <Typography sx={{ fontSize: '0.72rem', color: 'warning.main', fontWeight: 700 }}>
                  {overview?.alerts?.expiringCount || 0} in 30 days
                </Typography>
              </Box>
            </Box>
            {ol ? (
              Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} height={48} sx={{ mb: 0.5, bgcolor: 'rgba(255,255,255,0.04)', borderRadius: 1 }} />
              ))
            ) : overview?.alerts?.expiringLeases?.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', mt: 4 }}>No leases expiring soon</Typography>
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {overview?.alerts?.expiringLeases?.slice(0, 5).map((lease) => (
                  <Box key={lease.id} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 1.25, borderRadius: 1, bgcolor: alpha('#F59E0B', 0.05), border: '1px solid', borderColor: alpha('#F59E0B', 0.15) }}>
                    <Box>
                      <Typography sx={{ fontSize: '0.8rem', fontWeight: 600, color: 'text.primary' }}>
                        {lease.tenant.firstName} {lease.tenant.lastName}
                      </Typography>
                      <Typography variant="body2">{lease.unit.property.name} · {lease.unit.identifier}</Typography>
                    </Box>
                    <Box sx={{ textAlign: 'right' }}>
                      <Typography sx={{ fontSize: '0.72rem', fontWeight: 700, color: lease.daysRemaining <= 10 ? 'error.main' : 'warning.main' }}>
                        {lease.daysRemaining}d left
                      </Typography>
                      <Typography variant="body2">{formatDate(lease.endDate)}</Typography>
                    </Box>
                  </Box>
                ))}
              </Box>
            )}
            <Button size="small" endIcon={<ArrowForward sx={{ fontSize: '14px !important' }} />} sx={{ mt: 2, fontSize: '0.72rem' }} onClick={() => navigate('/leases?status=active')}>
              View all leases
            </Button>
          </Box>
        </Grid>

        {/* Recent activity */}
        <Grid item xs={12}>
          <Box sx={{ borderRadius: 2, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', overflow: 'hidden' }}>
            <Box sx={{ px: 3, py: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="h6">Recent Institutional Activity</Typography>
              <Button size="small" variant="outlined" onClick={() => navigate('/payments')} sx={{ fontSize: '0.7rem' }}>
                View Ledger
              </Button>
            </Box>
            <Divider />
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Description</TableCell>
                  <TableCell>Tenant</TableCell>
                  <TableCell>Category</TableCell>
                  <TableCell align="right">Amount</TableCell>
                  <TableCell align="center">Status</TableCell>
                  <TableCell>Date</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {ol ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <TableRow key={i}>
                      {Array.from({ length: 6 }).map((_, j) => (
                        <TableCell key={j}><Skeleton height={20} sx={{ bgcolor: 'rgba(255,255,255,0.04)' }} /></TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : (
                  overview?.recentActivity?.slice(0, 6).map((payment) => (
                    <TableRow key={payment.id}>
                      <TableCell>
                        <Typography sx={{ fontSize: '0.82rem', fontWeight: 500, color: 'text.primary' }}>
                          {payment.description || payment.category}
                        </Typography>
                        <Typography variant="body2">{payment.lease?.unit?.property?.name} · {payment.lease?.unit?.identifier}</Typography>
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.82rem' }}>
                        {payment.lease?.tenant?.firstName} {payment.lease?.tenant?.lastName}
                      </TableCell>
                      <TableCell>
                        <Typography sx={{ fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'text.secondary', fontWeight: 600 }}>
                          {payment.category.replace('_', ' ')}
                        </Typography>
                      </TableCell>
                      <TableCell align="right" sx={{ fontFamily: '"Syne", sans-serif', fontWeight: 700, fontSize: '0.85rem', color: 'text.primary' }}>
                        {formatNaira(payment.amount)}
                      </TableCell>
                      <TableCell align="center"><StatusChip status={payment.status} /></TableCell>
                      <TableCell sx={{ fontSize: '0.78rem', color: 'text.secondary' }}>{formatDate(payment.dateIssued)}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Box>
        </Grid>
      </Grid>
    </Box>
  );
}