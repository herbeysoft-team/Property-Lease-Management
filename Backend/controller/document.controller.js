const prisma = require('../config/prisma');
const { successResponse, errorResponse, paginate } = require('../utils/helper');
const { uploadDocument, uploadMultiple, handleUpload, getFileUrl, deleteFile } = require('../utils/upload');

// GET /api/documents
const getDocuments = async (req, res) => {
  try {
    const { tenantId, unitId, leaseId, type } = req.query;
    const { skip, take, buildMeta } = paginate(req.query);

    const where = {};
    if (tenantId) where.tenantId = parseInt(tenantId);
    if (unitId) where.unitId = parseInt(unitId);
    if (leaseId) where.leaseId = parseInt(leaseId);
    if (type) where.type = type;

    const [documents, total] = await Promise.all([
      prisma.document.findMany({
        where,
        skip,
        take,
        include: {
          tenant: { select: { id: true, firstName: true, lastName: true } },
          unit: { select: { id: true, identifier: true, property: { select: { name: true } } } },
          lease: { select: { id: true, referenceNo: true } },
        },
        orderBy: { uploadedAt: 'desc' },
      }),
      prisma.document.count({ where }),
    ]);

    return successResponse(res, documents, 200, buildMeta(total));
  } catch (err) {
    console.error('[getDocuments]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// GET /api/documents/:id
const getDocument = async (req, res) => {
  try {
    const doc = await prisma.document.findUnique({
      where: { id: parseInt(req.params.id) },
      include: {
        tenant: { select: { id: true, firstName: true, lastName: true } },
        unit: { select: { id: true, identifier: true } },
        lease: { select: { id: true, referenceNo: true } },
      },
    });
    if (!doc) return errorResponse(res, 'Document not found', 404);
    return successResponse(res, doc);
  } catch (err) {
    console.error('[getDocument]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// POST /api/documents/upload  — single file
const uploadSingleDocument = async (req, res) => {
  try {
    await handleUpload(uploadDocument)(req, res);

    if (!req.file) return errorResponse(res, 'No file provided', 400);

    const { name, type, tenantId, unitId, leaseId } = req.body;

    if (!name || !type) {
      return errorResponse(res, 'name and type are required', 400);
    }

    const validTypes = ['receipt', 'agreement', 'id', 'other'];
    if (!validTypes.includes(type)) {
      return errorResponse(res, `type must be one of: ${validTypes.join(', ')}`, 400);
    }

    const doc = await prisma.document.create({
      data: {
        name,
        type,
        fileUrl: getFileUrl(req.file),
        fileSize: req.file.size,
        mimeType: req.file.mimetype,
        tenantId: tenantId ? parseInt(tenantId) : null,
        unitId: unitId ? parseInt(unitId) : null,
        leaseId: leaseId ? parseInt(leaseId) : null,
      },
    });

    return successResponse(res, doc, 201);
  } catch (err) {
    console.error('[uploadSingleDocument]', err);
    return errorResponse(res, err.message || 'Upload failed', err.status || 500);
  }
};

// POST /api/documents/upload-multiple  — up to 5 files
const uploadMultipleDocuments = async (req, res) => {
  try {
    await handleUpload(uploadMultiple)(req, res);

    if (!req.files || req.files.length === 0) {
      return errorResponse(res, 'No files provided', 400);
    }

    const { type, tenantId, unitId, leaseId } = req.body;
    const validTypes = ['receipt', 'agreement', 'id', 'other'];
    const docType = validTypes.includes(type) ? type : 'other';

    const created = await prisma.document.createMany({
      data: req.files.map((file) => ({
        name: file.originalname,
        type: docType,
        fileUrl: getFileUrl(file),
        fileSize: file.size,
        mimeType: file.mimetype,
        tenantId: tenantId ? parseInt(tenantId) : null,
        unitId: unitId ? parseInt(unitId) : null,
        leaseId: leaseId ? parseInt(leaseId) : null,
      })),
    });

    return successResponse(res, { count: created.count, message: `${created.count} file(s) uploaded` }, 201);
  } catch (err) {
    console.error('[uploadMultipleDocuments]', err);
    return errorResponse(res, err.message || 'Upload failed', err.status || 500);
  }
};

// DELETE /api/documents/:id
const deleteDocument = async (req, res) => {
  try {
    const doc = await prisma.document.findUnique({ where: { id: parseInt(req.params.id) } });
    if (!doc) return errorResponse(res, 'Document not found', 404);

    // Remove file from disk
    deleteFile(doc.fileUrl);

    await prisma.document.delete({ where: { id: parseInt(req.params.id) } });
    return successResponse(res, { message: 'Document deleted' });
  } catch (err) {
    if (err.code === 'P2025') return errorResponse(res, 'Document not found', 404);
    console.error('[deleteDocument]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

module.exports = {
  getDocuments,
  getDocument,
  uploadSingleDocument,
  uploadMultipleDocuments,
  deleteDocument,
};