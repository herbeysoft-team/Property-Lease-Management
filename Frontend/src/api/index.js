import axios from 'axios';

const api = axios.create({
  //baseURL: 'http://localhost:5000/api',
  baseURL: 'https://okolobiz.app/api',
  timeout: 15000,
});

// Attach token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Handle 401 globally
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

// ── Auth ──────────────────────────────────────────────────────────────────────
export const authAPI = {
  login:          (data) => api.post('/auth/login', data),
  register:       (data) => api.post('/auth/register', data),
  me:             ()     => api.get('/auth/me'),
  changePassword: (data) => api.put('/auth/change-password', data),
  updateProfile:  (data) => api.put('/auth/profile', data),
};

// ── Dashboard ─────────────────────────────────────────────────────────────────
export const dashboardAPI = {
  overview:            ()       => api.get('/dashboard/overview'),
  financialSummary:    (year)   => api.get('/dashboard/financial-summary', { params: { year } }),
  propertyPerformance: ()       => api.get('/dashboard/property-performance'),
};

// ── Properties ────────────────────────────────────────────────────────────────
export const propertyAPI = {
  list:       (params) => api.get('/properties', { params }),
  get:        (id)     => api.get(`/properties/${id}`),
  create:     (data)   => api.post('/properties', data),
  update:     (id, data) => api.put(`/properties/${id}`, data),
  delete:     (id)     => api.delete(`/properties/${id}`),
  stats:      (id)     => api.get(`/properties/${id}/stats`),
  uploadImage:(id, formData) => api.post(`/properties/${id}/image`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
};

// ── Units ─────────────────────────────────────────────────────────────────────
export const unitAPI = {
  list:   (params)   => api.get('/units', { params }),
  get:    (id)       => api.get(`/units/${id}`),
  create: (data)     => api.post('/units', data),
  update: (id, data) => api.put(`/units/${id}`, data),
  delete: (id)       => api.delete(`/units/${id}`),
};

// ── Tenants ───────────────────────────────────────────────────────────────────
export const tenantAPI = {
  list:    (params)   => api.get('/tenants', { params }),
  get:     (id)       => api.get(`/tenants/${id}`),
  create:  (data)     => api.post('/tenants', data),
  update:  (id, data) => api.put(`/tenants/${id}`, data),
  delete:  (id)       => api.delete(`/tenants/${id}`),
  payments:(id, params) => api.get(`/tenants/${id}/payments`, { params }),
};

// ── Leases ────────────────────────────────────────────────────────────────────
export const leaseAPI = {
  list:     (params)   => api.get('/leases', { params }),
  expiring: (days)     => api.get('/leases/expiring', { params: { days } }),
  get:      (id)       => api.get(`/leases/${id}`),
  create:   (data)     => api.post('/leases', data),
  update:   (id, data) => api.put(`/leases/${id}`, data),
  delete:   (id)       => api.delete(`/leases/${id}`),
};

// ── Invoices ──────────────────────────────────────────────────────────────────
export const invoiceAPI = {
  list:     (params)   => api.get('/invoices', { params }),
  get:      (id)       => api.get(`/invoices/${id}`),
  create:   (data)     => api.post('/invoices', data),
  update:   (id, data) => api.put(`/invoices/${id}`, data),
  delete:   (id)       => api.delete(`/invoices/${id}`),
  markPaid: (id)       => api.post(`/invoices/${id}/mark-paid`),
};

// ── Payments ──────────────────────────────────────────────────────────────────
export const paymentAPI = {
  list:    (params)   => api.get('/payments', { params }),
  get:     (id)       => api.get(`/payments/${id}`),
  create:  (data)     => api.post('/payments', data),
  update:  (id, data) => api.put(`/payments/${id}`, data),
  delete:  (id)       => api.delete(`/payments/${id}`),
  receipt: (id)       => api.get(`/payments/${id}/receipt`),
};

// ── Documents ─────────────────────────────────────────────────────────────────
export const documentAPI = {
  list:           (params)   => api.get('/documents', { params }),
  get:            (id)       => api.get(`/documents/${id}`),
  upload:         (formData) => api.post('/documents/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  uploadMultiple: (formData) => api.post('/documents/upload-multiple', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  delete:         (id)       => api.delete(`/documents/${id}`),
};

// ── Maintenance ───────────────────────────────────────────────────────────────
export const maintenanceAPI = {
  list:   (params)   => api.get('/maintenance', { params }),
  get:    (id)       => api.get(`/maintenance/${id}`),
  create: (data)     => api.post('/maintenance', data),
  update: (id, data) => api.put(`/maintenance/${id}`, data),
  delete: (id)       => api.delete(`/maintenance/${id}`),
};

export default api;