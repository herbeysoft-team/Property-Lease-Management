import { Routes, Route, Navigate } from 'react-router-dom';
import { Box, CircularProgress } from '@mui/material';
import { useAuth } from './context/AuthContext';
import AppLayout from './components/layout/AppLayout';
import Login from './pages/Auth/Login';
import Dashboard from './pages/Dashboard/Dashboard';
import PropertiesList from './pages/Properties/PropertiesList';
import PropertyDetail from './pages/Properties/PropertyDetail';
import TenantsList from './pages/Tenants/TenantsList';
import TenantDetail from './pages/Tenants/TenantDetail';
import LeasesList from './pages/Leases/LeasesList';
import LeaseDetail from './pages/Leases/LeaseDetail';
import InvoicesList from './pages/Invoices/InvoicesList';
import PaymentsList from './pages/Payments/PaymentsList';
import MaintenanceList from './pages/Maintenance/MaintenanceList';
import DocumentsList from './pages/Documents/DocumentsList';

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  if (loading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', bgcolor: 'background.default' }}>
        <CircularProgress color="primary" />
      </Box>
    );
  }
  return isAuthenticated ? children : <Navigate to="/login" replace />;
};

const PublicRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return null;
  return isAuthenticated ? <Navigate to="/" replace /> : children;
};

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
      <Route path="/" element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
        <Route index element={<Dashboard />} />
        <Route path="properties" element={<PropertiesList />} />
        <Route path="properties/:id" element={<PropertyDetail />} />
        <Route path="tenants" element={<TenantsList />} />
        <Route path="tenants/:id" element={<TenantDetail />} />
        <Route path="leases" element={<LeasesList />} />
        <Route path="leases/:id" element={<LeaseDetail />} />
        <Route path="invoices" element={<InvoicesList />} />
        <Route path="payments" element={<PaymentsList />} />
        <Route path="maintenance" element={<MaintenanceList />} />
        <Route path="documents" element={<DocumentsList />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}