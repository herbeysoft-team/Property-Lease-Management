import { useRef } from 'react';
import {
  Dialog, DialogContent, Box, Typography, Button, Divider, IconButton,
} from '@mui/material';
import { Print, Download, Close } from '@mui/icons-material';
import logo from '../../assets/logo.png';

// ── Number to words (Naira) ──────────────────────────────────────────────────
const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

const convertChunk = (n) => {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : '');
  return ONES[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' ' + convertChunk(n % 100) : '');
};

const numberToWords = (amount) => {
  const num = Math.floor(parseFloat(amount || 0));
  if (num === 0) return 'Zero Naira Only';
  const billions  = Math.floor(num / 1_000_000_000);
  const millions  = Math.floor((num % 1_000_000_000) / 1_000_000);
  const thousands = Math.floor((num % 1_000_000) / 1_000);
  const remainder = num % 1_000;
  let words = '';
  if (billions)  words += convertChunk(billions)  + ' Billion ';
  if (millions)  words += convertChunk(millions)  + ' Million ';
  if (thousands) words += convertChunk(thousands) + ' Thousand ';
  if (remainder) words += convertChunk(remainder);
  return words.trim() + ' Naira Only';
};

// ── Date formatter ────────────────────────────────────────────────────────────
const fmt = (d) => {
  if (!d) return '_______________';
  return new Date(d).toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' });
};

// ── Naira formatter ───────────────────────────────────────────────────────────
const fmtNaira = (v) =>
  new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', minimumFractionDigits: 2 }).format(parseFloat(v || 0));

// ─────────────────────────────────────────────────────────────────────────────
// ReceiptSlip — renders the slip and triggers print/download
// Props:
//   open       — boolean
//   onClose    — function
//   type       — 'payment' | 'invoice'
//   data       — payment or invoice object from API
// ─────────────────────────────────────────────────────────────────────────────
export function ReceiptSlip({ open, onClose, type = 'payment', data }) {
  const slipRef = useRef();

  if (!data) return null;

  // ── Normalise fields across payment vs invoice ───────────────────────────
  const isPayment = type === 'payment';

  const receiptNo   = isPayment ? data.receiptNo   : data.invoiceNo;
  const txnId       = isPayment ? data.transactionId : null;
  const dateIssued  = isPayment ? data.dateIssued  : data.createdAt;
  const dueDate     = isPayment ? null              : data.dueDate;
  const amount      = isPayment ? data.amount       : data.amount;
  const status      = data.status;
  const start       = data.lease.start;
  const end         = data.lease.end;
  const duration    = data.lease.duration;

  // tenant / lease may be nested differently depending on which endpoint fetched this
  const tenant      = data.lease?.tenant ?? data.tenant ?? null;
  const tenantName  = tenant
    ? `${tenant.firstName ?? ''} ${tenant.lastName ?? ''}`.trim()
    : data.tenantName ?? '_______________';

  const unit        = data.lease?.unit ?? data.unit ?? null;
  const propertyName = unit?.property?.name ?? '';
  const unitId      = unit?.identifier ?? '';
  const leaseRef    = data.lease?.referenceNo ?? data.referenceNo ?? '';

  const paymentFor  = isPayment
    ? ( data.description || `${duration} ${(data.category || '').replace(/_/g, ' ').toUpperCase()} — ${propertyName}${unitId ? ' · ' + unitId : ''}`)
    : (data.notes || `Invoice for ${propertyName}${unitId ? ' · ' + unitId : ''}`);

  const amountWords = numberToWords(amount);

  // ── Print handler ────────────────────────────────────────────────────────
  const handlePrint = () => {
    const content = slipRef.current.innerHTML;
    const win = window.open('', '_blank', 'width=800,height=600');
    win.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Okolotz Receipt ${receiptNo}</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { font-family: 'Georgia', serif; background: #fff; }
          @media print {
            body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          }
        </style>
      </head>
      <body>${content}</body>
      </html>
    `);
    win.document.close();
    win.focus();
    setTimeout(() => { win.print(); win.close(); }, 400);
  };

  // ── Slip HTML (inline styles — works in print window) ───────────────────
  const slipStyle = {
    width: '680px',
    margin: '0 auto',
    background: '#fff',
    border: '2px solid #5B21B6',
    borderRadius: '4px',
    padding: '0',
    fontFamily: 'Georgia, serif',
    color: '#1a1a2e',
    position: 'relative',
    overflow: 'hidden',
  };

  const STATUS_COLOR = {
    cleared: '#15803D', paid: '#15803D',
    pending: '#B45309',
    arrears: '#B45309', overdue: '#DC2626',
    cancelled: '#6B7280',
  };
  const statusColor = STATUS_COLOR[status] || '#374151';

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth
      PaperProps={{ sx: { bgcolor: '#F8FAFC', borderRadius: 2, maxWidth: 760 } }}
    >
      {/* Dialog toolbar */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 3, py: 1.5, borderBottom: '1px solid rgba(255,255,255,0.08)', bgcolor: '#0D1B2A' }}>
        <Typography sx={{ fontFamily: '"Syne", sans-serif', fontWeight: 700, fontSize: '0.85rem', color: '#fff', letterSpacing: '0.08em' }}>
          {isPayment ? '🧾 PAYMENT RECEIPT' : '📄 INVOICE SLIP'}
        </Typography>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button size="small" variant="outlined" startIcon={<Print sx={{ fontSize: '15px !important' }} />}
            onClick={handlePrint}
            sx={{ fontSize: '0.72rem', borderColor: 'rgba(255,255,255,0.2)', color: '#fff', '&:hover': { borderColor: '#22A34C', color: '#22A34C' } }}
          >
            Print / Save PDF
          </Button>
          <IconButton size="small" onClick={onClose} sx={{ color: 'rgba(255,255,255,0.5)' }}><Close fontSize="small" /></IconButton>
        </Box>
      </Box>

      <DialogContent sx={{ p: 3 }}>
        {/* The slip itself */}
        <div ref={slipRef}>
          <div style={slipStyle}>

            {/* Purple diagonal watermark stripe */}
            <div style={{ position: 'absolute', top: 0, right: 0, width: 120, height: 120, background: 'linear-gradient(135deg, transparent 50%, rgba(91,33,182,0.06) 50%)', pointerEvents: 'none' }} />

            {/* Header band */}
            <div style={{ background: '#5B21B6', padding: '18px 28px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                    <img
                    src={logo}
                    alt="Okolotz Logo"
                    style={{
                      height: 70,
                      objectFit: "contain",
                      filter: "brightness(0) invert(1)"
                    }}
                  />
                    </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.3)', borderRadius: 4, padding: '5px 14px', display: 'inline-block' }}>
                  <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.7)', letterSpacing: '0.14em', textTransform: 'uppercase', marginBottom: 2 }}>
                    {isPayment ? 'Receipt No.' : 'Invoice No.'}
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: '#fff', letterSpacing: '0.05em' }}>
                    {receiptNo}
                  </div>
                </div>
              </div>
            </div>

            {/* Sub-header */}
            <div style={{ background: '#EDE9FE', padding: '8px 28px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#5B21B6', letterSpacing: '0.16em', textTransform: 'uppercase' }}>
                House / Shop Payment {isPayment ? 'Receipt' : 'Invoice'}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {txnId && (
                  <span style={{ fontSize: 9, color: '#7C3AED', letterSpacing: '0.08em' }}>
                    TXN: {txnId}
                  </span>
                )}
                <span style={{
                  fontSize: 9, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase',
                  padding: '2px 8px', borderRadius: 3,
                  background: statusColor + '18', color: statusColor, border: `1px solid ${statusColor}44`,
                }}>
                  {status?.toUpperCase()}
                </span>
              </div>
            </div>

            {/* Address strip */}
            <div style={{ background: '#F5F3FF', padding: '6px 28px', fontSize: 9.5, color: '#6D28D9', textAlign: 'center', borderBottom: '1px solid #DDD6FE' }}>
              No. 17, Okolo Compound, Idi-Ape, Ilorin, Kwara State. Tel: 07061009444
            </div>

            {/* Body fields */}
            <div style={{ padding: '24px 28px 20px' }}>

              {/* Date row */}
              <div style={{ display: 'flex', alignItems: 'baseline', marginBottom: 18, gap: 12 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#374151', minWidth: 120 }}>Date:</span>
                <div style={{ flex: 1, borderBottom: '1.5px solid #7C3AED', paddingBottom: 3 }}>
                  <span style={{ fontSize: 13, color: '#1F2937' }}>{fmt(dateIssued)}</span>
                </div>
                {dueDate && (
                  <>
                    <span style={{ fontSize: 11, color: '#6B7280', minWidth: 60 }}>Due Date:</span>
                    <div style={{ flex: 1, borderBottom: '1.5px solid #7C3AED', paddingBottom: 3 }}>
                      <span style={{ fontSize: 13, color: '#DC2626', fontWeight: 700 }}>{fmt(dueDate)}</span>
                    </div>
                  </>
                )}
              </div>

              {/* Received from */}
              <div style={{ display: 'flex', alignItems: 'baseline', marginBottom: 18, gap: 12 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#374151', minWidth: 120 }}>Received from:</span>
                <div style={{ flex: 1, borderBottom: '1.5px solid #7C3AED', paddingBottom: 3 }}>
                  <span style={{ fontSize: 14, fontWeight: 700, color: '#1F2937', textTransform: 'uppercase' }}>{tenantName}</span>
                </div>
              </div>

              {/* Being payment for */}
              <div style={{ display: 'flex', alignItems: 'flex-start', marginBottom: 18, gap: 12 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#374151', minWidth: 120, paddingTop: 3 }}>Being payment for:</span>
                <div style={{ flex: 1 }}>
                  <div style={{ borderBottom: '1.5px solid #7C3AED', paddingBottom: 4, marginBottom: 6 }}>
                    <span style={{ fontSize: 13, color: '#1F2937', fontWeight: 600 }}>{paymentFor}</span>
                  </div>
                  {(propertyName || unitId) && (
                    <div style={{ borderBottom: '1.5px solid #DDD6FE', paddingBottom: 3 }}>
                      <span style={{ fontSize: 11, color: '#6D28D9' }}>
                        {propertyName}{unitId ? ` · Unit ${unitId}` : ''}{leaseRef ? ` · Ref: ${leaseRef}` : ''}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Starting From and Date */}
              {isPayment && (
                <div style={{display: 'flex', flexDirection:"row", flex:1, gap: 30}}>
                <div style={{ display: 'flex', alignItems: 'flex-start', marginBottom: 18 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: '#374151', minWidth: 120, paddingTop: 3 }}>Starting From:</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ borderBottom: '1.5px solid #7C3AED', paddingBottom: 4, marginBottom: 6 }}>
                    <span style={{ fontSize: 13, color: '#1F2937', fontWeight: 600 }}>{fmt(start)}</span>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'flex-start', marginBottom: 18 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#374151', minWidth: 120, paddingTop: 3 }}>Ending On:</span>
                <div style={{ flex: 1 }}>
                  <div style={{ borderBottom: '1.5px solid #7C3AED', paddingBottom: 4, marginBottom: 6 }}>
                    <span style={{ fontSize: 13, color: '#1F2937', fontWeight: 600 }}>{fmt(end)}</span>
                  </div>
                </div>
              </div>
              </div>
              )}

              {/* Amount box */}
              <div style={{ background: '#F5F3FF', border: '2px solid #5B21B6', borderRadius: 6, padding: '16px 20px', marginBottom: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: 9, letterSpacing: '0.14em', color: '#7C3AED', textTransform: 'uppercase', marginBottom: 6 }}>
                    Total Sum (NGN)
                  </div>
                  <div style={{ fontSize: 28, fontWeight: 700, color: '#5B21B6', fontFamily: 'Georgia, serif' }}>
                    {fmtNaira(amount)}
                  </div>
                </div>
                <div style={{ width: 1, height: 50, background: '#DDD6FE' }} />
                <div style={{ fontSize: 9, color: '#7C3AED', letterSpacing: '0.08em', maxWidth: 180, textAlign: 'right', lineHeight: 1.4 }}>
                  VERIFIED SECURE
                </div>
              </div>

              {/* Amount in words */}
              <div style={{ display: 'flex', alignItems: 'baseline', marginBottom: 22, gap: 12 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#374151', minWidth: 120 }}>Amount in words:</span>
                <div style={{ flex: 1, borderBottom: '1.5px solid #7C3AED', paddingBottom: 4 }}>
                  <span style={{ fontSize: 12, color: '#1F2937', fontStyle: 'italic', fontWeight: 600 }}>{amountWords}</span>
                </div>
              </div>

              {/* Divider */}
              <div style={{ height: 1, background: '#DDD6FE', margin: '8px 0 20px' }} />

              {/* Signature & stamp row */}
<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
  
  {/* Signature */}
  <div style={{ flex: 1 }}>
    <div style={{
      borderTop: '1.5px solid #5B21B6',
      paddingTop: 6,
      marginTop: 48,
      marginRight: 40
    }}>
      <span style={{ fontSize: 11, fontWeight: 700, color: '#374151' }}>
        Receiver's Sign.
      </span>
    </div>
  </div>

  {/* Stamp */}
  <div style={{
    width: 110,
    height: 110,
    borderRadius: '50%',
    border: '3px solid #7C3AED',
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transform: 'rotate(-12deg)', // slight tilt = realism
    boxShadow: '0 0 8px rgba(124,58,237,0.25)',
    background: 'radial-gradient(circle, rgba(124,58,237,0.08) 40%, transparent 70%)'
  }}>

    {/* Inner ring */}
    <div style={{
      position: 'absolute',
      width: '80%',
      height: '80%',
      borderRadius: '50%',
      border: '1px dashed #7C3AED'
    }} />

    {/* Stamp text */}
    <div style={{
      textAlign: 'center',
      color: '#6D28D9',
      fontWeight: 'bold',
      letterSpacing: '0.12em',
      fontSize: 10,
      lineHeight: 1.4,
      opacity: 0.85 // faded ink feel
    }}>
      OKOLOTZ<br />
      OFFICIAL<br />
      STAMP
    </div>
  </div>

</div>

              {/* Warning notice (from physical receipt) */}
              <div style={{ marginTop: 10, padding: '8px 10px', border: '1px solid #DDD6FE', borderRadius: 4, background: '#FAF5FF' }}>
                <h6 style={{ fontSize: 14, color: '#6D28D9', lineHeight: 1.5, textAlign: 'center' }}>
                  Remember not to sublet or transfer your room/shop to anybody without the consent of the Landlord or Caretaker.
                </h6>
              </div>
            </div>

            {/* Footer */}
            <div style={{ background: '#5B21B6', padding: '8px 28px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 9, color: 'rgba(255,255,255,0.6)', letterSpacing: '0.08em' }}>
                Generated: {new Date().toLocaleString('en-NG')}
              </span>
              <span style={{ fontSize: 9, color: 'rgba(255,255,255,0.6)', letterSpacing: '0.08em' }}>
                {isPayment ? `AUDIT: OKL-${receiptNo}` : `INV-REF: ${receiptNo}`}
              </span>
            </div>

          </div>
        </div>

        {/* Instructions */}
        <Box sx={{ mt: 2, px: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
          <Print sx={{ fontSize: 14, color: 'text.disabled' }} />
          <Typography variant="body2" color="text.secondary">
            Click <strong>Print / Save PDF</strong> → in the print dialog, choose <em>Save as PDF</em> as the destination to download.
          </Typography>
        </Box>
      </DialogContent>
    </Dialog>
  );
}