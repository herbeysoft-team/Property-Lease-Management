import { alpha } from '@mui/material/styles';

// ── Currency ──────────────────────────────────────────────────────────────────
export const formatNaira = (amount, compact = false) => {
  const num = parseFloat(amount || 0);
  if (compact && num >= 1_000_000) {
    return `₦${(num / 1_000_000).toFixed(1)}M`;
  }
  if (compact && num >= 1_000) {
    return `₦${(num / 1_000).toFixed(0)}K`;
  }
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 2,
  }).format(num);
};

// ── Dates ─────────────────────────────────────────────────────────────────────
export const formatDate = (date) => {
  if (!date) return '—';
  return new Date(date).toLocaleDateString('en-NG', {
    day: 'numeric', month: 'short', year: 'numeric',
  });
};

export const formatDateTime = (date) => {
  if (!date) return '—';
  return new Date(date).toLocaleString('en-NG', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
};

export const daysUntil = (date) => {
  const diff = new Date(date) - new Date();
  return Math.round(diff / (1000 * 60 * 60 * 24));
};

// ── Status helpers ────────────────────────────────────────────────────────────
export const STATUS_CONFIG = {
  // Leases
  active:       { label: 'Active',        color: '#22A34C', bg: 'rgba(34,163,76,0.12)'  },
  expired:      { label: 'Expired',       color: '#EF4444', bg: 'rgba(239,68,68,0.12)'  },
  terminated:   { label: 'Terminated',    color: '#64748B', bg: 'rgba(100,116,139,0.12)'},
  renewal_sent: { label: 'Renewal Sent',  color: '#F59E0B', bg: 'rgba(245,158,11,0.12)' },
  // Payments
  cleared:      { label: 'Cleared',       color: '#22A34C', bg: 'rgba(34,163,76,0.12)'  },
  overdue:      { label: 'Overdue',       color: '#EF4444', bg: 'rgba(239,68,68,0.12)'  },
  arrears:      { label: 'Arrears',       color: '#F59E0B', bg: 'rgba(245,158,11,0.12)' },
  pending:      { label: 'Pending',       color: '#38BDF8', bg: 'rgba(56,189,248,0.12)' },
  // Invoice
  paid:         { label: 'Paid',          color: '#22A34C', bg: 'rgba(34,163,76,0.12)'  },
  cancelled:    { label: 'Cancelled',     color: '#64748B', bg: 'rgba(100,116,139,0.12)'},
  // Units
  occupied:     { label: 'Occupied',      color: '#22A34C', bg: 'rgba(34,163,76,0.12)'  },
  vacant:       { label: 'Vacant',        color: '#38BDF8', bg: 'rgba(56,189,248,0.12)' },
  // Maintenance
  in_progress:  { label: 'In Progress',   color: '#F59E0B', bg: 'rgba(245,158,11,0.12)' },
  resolved:     { label: 'Resolved',      color: '#22A34C', bg: 'rgba(34,163,76,0.12)'  },
};

export const getStatusStyle = (status) =>
  STATUS_CONFIG[status] || { label: status, color: '#94A3B8', bg: 'rgba(148,163,184,0.1)' };

// ── Priority ──────────────────────────────────────────────────────────────────
export const PRIORITY_CONFIG = {
  low:    { label: 'Low',    color: '#64748B' },
  normal: { label: 'Normal', color: '#38BDF8' },
  high:   { label: 'High',   color: '#F59E0B' },
  urgent: { label: 'Urgent', color: '#EF4444' },
};

// ── Property type ─────────────────────────────────────────────────────────────
export const TYPE_LABEL = {
  residential: 'Residential',
  commercial:  'Commercial',
};

// ── Frequency ─────────────────────────────────────────────────────────────────
export const FREQUENCY_LABEL = {
  annual:     'Annual',
  'bi-annual':'Bi-Annual',
  quarterly:  'Quarterly',
  monthly:    'Monthly',
};

// ── Error message extractor ───────────────────────────────────────────────────
export const getErrorMessage = (err) =>
  err?.response?.data?.message || err?.message || 'An unexpected error occurred';

// ── Initials avatar ───────────────────────────────────────────────────────────
export const getInitials = (firstName, lastName) =>
  `${(firstName || '')[0] || ''}${(lastName || '')[0] || ''}`.toUpperCase();

// ── Occupancy color ───────────────────────────────────────────────────────────
export const occupancyColor = (rate) => {
  const n = parseFloat(rate);
  if (n >= 90) return '#22A34C';
  if (n >= 70) return '#F59E0B';
  return '#EF4444';
};