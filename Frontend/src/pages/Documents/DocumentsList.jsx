import { useState, useCallback, useRef } from 'react';
import {
  Box, Typography, Table, TableHead, TableBody, TableRow, TableCell,
  Button, Select, MenuItem, FormControl, InputLabel, Alert, Skeleton,
  Dialog, DialogTitle, DialogContent, DialogActions, TextField, Grid,
  IconButton, Tooltip, LinearProgress, Chip,
} from '@mui/material';
import { UploadFile, Delete, OpenInNew, FolderOpen } from '@mui/icons-material';
import { alpha } from '@mui/material/styles';
import { documentAPI } from '../../api';
import { usePaginatedApi } from '../../hooks/useApi';
import { PageHeader } from '../../components/common/PageHeader';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { formatDate, getErrorMessage } from '../../utils';
import { useToast } from '../../context/ToastContext';

const DOC_TYPES = ['receipt', 'agreement', 'id', 'other'];

const TYPE_COLOR = {
  receipt:   { color: '#22A34C', bg: 'rgba(34,163,76,0.1)' },
  agreement: { color: '#38BDF8', bg: 'rgba(56,189,248,0.1)' },
  id:        { color: '#F59E0B', bg: 'rgba(245,158,11,0.1)' },
  other:     { color: '#94A3B8', bg: 'rgba(148,163,184,0.1)' },
};

export default function DocumentsList() {
  const { success, error: showError } = useToast();
  const fileRef = useRef();

  const { data: documents, loading, error, refetch, updateParams } = usePaginatedApi(
    useCallback((p) => documentAPI.list(p), [])
  );

  const [typeFilter, setTypeFilter] = useState('');
  const [open, setOpen]             = useState(false);
  const [delTarget, setDelTarget]   = useState(null);
  const [uploading, setUploading]   = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [deleting, setDeleting]     = useState(false);
  const [uploadForm, setUploadForm] = useState({ name: '', type: 'other', leaseId: '', tenantId: '' });
  const [selectedFile, setSelectedFile] = useState(null);

  const handleTypeFilter = (v) => { setTypeFilter(v); updateParams({ type: v }); };

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setSelectedFile(file);
    if (!uploadForm.name) setUploadForm((p) => ({ ...p, name: file.name.replace(/\.[^.]+$/, '') }));
  };

  const handleUpload = async () => {
    if (!selectedFile) { showError('Please select a file'); return; }
    if (!uploadForm.name) { showError('Document name is required'); return; }

    const formData = new FormData();
    formData.append('file', selectedFile);
    formData.append('name', uploadForm.name);
    formData.append('type', uploadForm.type);
    if (uploadForm.leaseId)  formData.append('leaseId',  uploadForm.leaseId);
    if (uploadForm.tenantId) formData.append('tenantId', uploadForm.tenantId);

    setUploading(true);
    setUploadProgress(0);
    try {
      await documentAPI.upload(formData);
      success('Document uploaded successfully');
      setOpen(false);
      setSelectedFile(null);
      setUploadForm({ name: '', type: 'other', leaseId: '', tenantId: '' });
      refetch();
    } catch (err) { showError(getErrorMessage(err)); }
    finally { setUploading(false); setUploadProgress(0); }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await documentAPI.delete(delTarget);
      success('Document deleted');
      setDelTarget(null);
      refetch();
    } catch (err) { showError(getErrorMessage(err)); }
    finally { setDeleting(false); }
  };

  const formatFileSize = (bytes) => {
    if (!bytes) return '—';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / 1048576).toFixed(1)} MB`;
  };

  return (
    <Box>
      <PageHeader
        title="Document Store"
        subtitle="Centralized storage for receipts, agreements, IDs and other records"
        breadcrumbs={[{ label: 'Dashboard', href: '/' }, { label: 'Documents' }]}
        action={() => setOpen(true)}
        actionLabel="Upload Document"
        actionIcon={UploadFile}
      />

      <Box sx={{ display: 'flex', gap: 2, mb: 3 }}>
        <FormControl sx={{ minWidth: 160 }} size="small">
          <InputLabel>Document Type</InputLabel>
          <Select value={typeFilter} label="Document Type" onChange={(e) => handleTypeFilter(e.target.value)}>
            <MenuItem value="">All Types</MenuItem>
            {DOC_TYPES.map((t) => <MenuItem key={t} value={t} sx={{ textTransform: 'capitalize' }}>{t}</MenuItem>)}
          </Select>
        </FormControl>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <Box sx={{ borderRadius: 2, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', overflow: 'hidden' }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Type</TableCell>
              <TableCell>Linked To</TableCell>
              <TableCell>Size</TableCell>
              <TableCell>Uploaded</TableCell>
              <TableCell align="center">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading
              ? Array.from({ length: 6 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 6 }).map((_, j) => <TableCell key={j}><Skeleton height={20} sx={{ bgcolor: 'rgba(255,255,255,0.04)' }} /></TableCell>)}
                  </TableRow>
                ))
              : documents?.map((doc) => {
                  const tc = TYPE_COLOR[doc.type] || TYPE_COLOR.other;
                  return (
                    <TableRow key={doc.id}>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <FolderOpen sx={{ fontSize: 16, color: 'text.disabled' }} />
                          <Typography sx={{ fontSize: '0.85rem', fontWeight: 500, color: 'text.primary' }}>{doc.name}</Typography>
                        </Box>
                        {doc.mimeType && <Typography variant="body2" sx={{ ml: 3 }}>{doc.mimeType}</Typography>}
                      </TableCell>
                      <TableCell>
                        <Box sx={{ display: 'inline-flex', px: 1, py: 0.25, borderRadius: 1, bgcolor: tc.bg, color: tc.color, fontSize: '0.65rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                          {doc.type}
                        </Box>
                      </TableCell>
                      <TableCell>
                        {doc.tenant && <Typography sx={{ fontSize: '0.8rem' }}>{doc.tenant.firstName} {doc.tenant.lastName}</Typography>}
                        {doc.lease  && <Typography sx={{ fontSize: '0.78rem', color: 'text.secondary' }}>Lease {doc.lease.referenceNo}</Typography>}
                        {doc.unit   && <Typography sx={{ fontSize: '0.78rem', color: 'text.secondary' }}>{doc.unit.identifier}</Typography>}
                        {!doc.tenant && !doc.lease && !doc.unit && <Typography variant="body2" color="text.disabled">—</Typography>}
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.8rem', color: 'text.secondary' }}>{formatFileSize(doc.fileSize)}</TableCell>
                      <TableCell sx={{ fontSize: '0.78rem', color: 'text.secondary' }}>{formatDate(doc.uploadedAt)}</TableCell>
                      <TableCell align="center">
                        <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'center' }}>
                          <Tooltip title="View / Download">
                            <IconButton size="small" component="a" href={doc.fileUrl} target="_blank" sx={{ color: 'primary.main' }}>
                              <OpenInNew fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Delete">
                            <IconButton size="small" onClick={() => setDelTarget(doc.id)} sx={{ color: 'error.light' }}>
                              <Delete fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </Box>
                      </TableCell>
                    </TableRow>
                  );
                })
            }
            {!loading && documents?.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} align="center" sx={{ py: 6 }}>
                  <FolderOpen sx={{ fontSize: 40, color: 'text.disabled', mb: 1 }} />
                  <Typography color="text.secondary">No documents uploaded yet</Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Box>

      {/* Upload Dialog */}
      <Dialog open={open} onClose={() => !uploading && setOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Upload Document</DialogTitle>
        <DialogContent sx={{ pt: '16px !important', display: 'flex', flexDirection: 'column', gap: 2 }}>
          {/* File drop zone */}
          <Box
            onClick={() => fileRef.current?.click()}
            sx={{
              border: '2px dashed',
              borderColor: selectedFile ? 'primary.main' : 'divider',
              borderRadius: 2,
              p: 3,
              textAlign: 'center',
              cursor: 'pointer',
              bgcolor: selectedFile ? alpha('#22A34C', 0.05) : 'transparent',
              transition: 'all 0.2s',
              '&:hover': { borderColor: 'primary.main', bgcolor: alpha('#22A34C', 0.04) },
            }}
          >
            <UploadFile sx={{ fontSize: 32, color: selectedFile ? 'primary.main' : 'text.disabled', mb: 1 }} />
            <Typography sx={{ fontSize: '0.85rem', fontWeight: 500, color: selectedFile ? 'primary.main' : 'text.secondary' }}>
              {selectedFile ? selectedFile.name : 'Click to select file'}
            </Typography>
            {selectedFile && <Typography variant="body2" sx={{ mt: 0.25 }}>{formatFileSize(selectedFile.size)}</Typography>}
            <input ref={fileRef} type="file" hidden accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp" onChange={handleFileSelect} />
          </Box>

          <TextField label="Document Name *" fullWidth value={uploadForm.name} onChange={(e) => setUploadForm((p) => ({ ...p, name: e.target.value }))} />

          <FormControl fullWidth size="small">
            <InputLabel>Document Type</InputLabel>
            <Select value={uploadForm.type} label="Document Type" onChange={(e) => setUploadForm((p) => ({ ...p, type: e.target.value }))}>
              {DOC_TYPES.map((t) => <MenuItem key={t} value={t} sx={{ textTransform: 'capitalize' }}>{t}</MenuItem>)}
            </Select>
          </FormControl>

          <TextField label="Lease ID (optional)" type="number" fullWidth value={uploadForm.leaseId} onChange={(e) => setUploadForm((p) => ({ ...p, leaseId: e.target.value }))} />
          <TextField label="Tenant ID (optional)" type="number" fullWidth value={uploadForm.tenantId} onChange={(e) => setUploadForm((p) => ({ ...p, tenantId: e.target.value }))} />

          {uploading && <LinearProgress variant="indeterminate" sx={{ borderRadius: 1 }} />}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button onClick={() => setOpen(false)} variant="outlined" disabled={uploading}>Cancel</Button>
          <Button onClick={handleUpload} variant="contained" disabled={uploading || !selectedFile}>
            {uploading ? 'Uploading…' : 'Upload'}
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog open={!!delTarget} onClose={() => setDelTarget(null)} onConfirm={handleDelete} title="Delete Document" message="Delete this document? The file will be permanently removed." loading={deleting} />
    </Box>
  );
}