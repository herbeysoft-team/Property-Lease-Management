require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const path    = require('path');


const authRoutes        = require('./routes/auth.routes');
const propertyRoutes    = require('./routes/property.routes');
const unitRoutes        = require('./routes/unit.routes');
const tenantRoutes      = require('./routes/tenant.routes');
const leaseRoutes       = require('./routes/lease.routes');
const invoiceRoutes     = require('./routes/invoice.routes');
const paymentRoutes     = require('./routes/payment.routes');
const documentRoutes    = require('./routes/document.routes');
const maintenanceRoutes = require('./routes/maintenance.routes');
const dashboardRoutes   = require('./routes/dashboard.routes');



const app = express();

app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:3000', credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));


app.use('/api/auth',        authRoutes);
app.use('/api/properties',  propertyRoutes);
app.use('/api/units',       unitRoutes);
app.use('/api/tenants',     tenantRoutes);
app.use('/api/leases',      leaseRoutes);
app.use('/api/invoices',    invoiceRoutes);
app.use('/api/payments',    paymentRoutes);
app.use('/api/documents',   documentRoutes);
app.use('/api/maintenance', maintenanceRoutes);
app.use('/api/dashboard',   dashboardRoutes);

app.get('/api/health', async (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    services: { mysql: 'connected' },
  });
});

app.use((req, res) => res.status(404).json({ success: false, message: `Route ${req.method} ${req.path} not found` }));

app.use((err, req, res, next) => {
  console.error('[GlobalError]', err);
  res.status(err.status || 500).json({ success: false, message: err.message || 'Internal Server Error' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📡 API:    http://localhost:${PORT}/api`);
  console.log(`🩺 Health: http://localhost:${PORT}/api/health`);
});

module.exports = app;