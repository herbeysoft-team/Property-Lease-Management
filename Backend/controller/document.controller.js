const db = require('../utils/db');
const { successResponse, errorResponse, paginate } = require('../utils/helper');
const { uploadDocument, uploadMultiple, handleUpload, getFileUrl, deleteFile } = require('../utils/upload');

const shapeDoc = (row) => ({
  id: row.id, name: row.name, type: row.type, fileUrl: row.fileUrl,
  fileSize: row.fileSize, mimeType: row.mimeType, uploadedAt: row.uploadedAt,
  tenantId: row.tenantId, unitId: row.unitId, leaseId: row.leaseId,
  tenant: row.t_id   ? { id: row.t_id, firstName: row.firstName, lastName: row.lastName } : null,
  unit:   row.u_id   ? { id: row.u_id, identifier: row.identifier, property: { name: row.prop_name } } : null,
  lease:  row.l_id   ? { id: row.l_id, referenceNo: row.referenceNo } : null,
});

const DOC_SELECT = `
  SELECT d.*,
    t.id AS t_id, t.firstName, t.lastName,
    u.id AS u_id, u.identifier, p.name AS prop_name,
    l.id AS l_id, l.referenceNo
  FROM document d
  LEFT JOIN tenant    t ON t.id = d.tenantId
  LEFT JOIN unit      u ON u.id = d.unitId
  LEFT JOIN property p ON p.id = u.propertyId
  LEFT JOIN lease     l ON l.id = d.leaseId
`;

// GET /api/documents
const getDocuments = async (req, res) => {
  try {
    const { tenantId, unitId, leaseId, type } = req.query;
    const { skip, take, buildMeta } = paginate(req.query);

    let where = 'WHERE 1=1'; const params = [];
    if (tenantId) { where += ' AND d.tenantId = ?'; params.push(parseInt(tenantId)); }
    if (unitId)   { where += ' AND d.unitId = ?';   params.push(parseInt(unitId)); }
    if (leaseId)  { where += ' AND d.leaseId = ?';  params.push(parseInt(leaseId)); }
    if (type)     { where += ' AND d.type = ?';      params.push(type); }

    const [[{ total }]] = await db.query(`SELECT COUNT(*) AS total FROM document d ${where}`, params);
    const [rows] = await db.query(`${DOC_SELECT} ${where} ORDER BY d.uploadedAt DESC LIMIT ? OFFSET ?`, [...params, take, skip]);

    return successResponse(res, rows.map(shapeDoc), 200, buildMeta(total));
  } catch (err) {
    console.error('[getDocuments]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// GET /api/documents/:id
const getDocument = async (req, res) => {
  try {
    const [rows] = await db.query(`${DOC_SELECT} WHERE d.id = ?`, [parseInt(req.params.id)]);
    if (!rows.length) return errorResponse(res, 'Document not found', 404);
    return successResponse(res, shapeDoc(rows[0]));
  } catch (err) {
    console.error('[getDocument]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// POST /api/documents/upload
const uploadSingleDocument = async (req, res) => {
  try {
    await handleUpload(uploadDocument)(req, res);
    if (!req.file) return errorResponse(res, 'No file provided', 400);

    const { name, type, tenantId, unitId, leaseId } = req.body;
    if (!name || !type) return errorResponse(res, 'name and type are required', 400);

    const validTypes = ['receipt', 'agreement', 'id', 'other'];
    if (!validTypes.includes(type)) return errorResponse(res, `type must be one of: ${validTypes.join(', ')}`, 400);

    const [result] = await db.query(
      `INSERT INTO document (name, type, fileUrl, fileSize, mimeType, tenantId, unitId, leaseId)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [name, type, getFileUrl(req.file), req.file.size, req.file.mimetype,
       tenantId ? parseInt(tenantId) : null,
       unitId   ? parseInt(unitId)   : null,
       leaseId  ? parseInt(leaseId)  : null]
    );

    const [rows] = await db.query(`${DOC_SELECT} WHERE d.id = ?`, [result.insertId]);
    return successResponse(res, shapeDoc(rows[0]), 201);
  } catch (err) {
    console.error('[uploadSingleDocument]', err);
    return errorResponse(res, err.message || 'Upload failed', err.status || 500);
  }
};

// POST /api/documents/upload-multiple
const uploadMultipleDocuments = async (req, res) => {
  try {
    await handleUpload(uploadMultiple)(req, res);
    if (!req.files || req.files.length === 0) return errorResponse(res, 'No files provided', 400);

    const { type, tenantId, unitId, leaseId } = req.body;
    const validTypes = ['receipt', 'agreement', 'id', 'other'];
    const docType = validTypes.includes(type) ? type : 'other';

    const values = req.files.map(f => [
      f.originalname, docType, getFileUrl(f), f.size, f.mimetype,
      tenantId ? parseInt(tenantId) : null,
      unitId   ? parseInt(unitId)   : null,
      leaseId  ? parseInt(leaseId)  : null,
    ]);

    // Bulk insert
    for (const v of values) {
      await db.query(
        `INSERT INTO document (name, type, fileUrl, fileSize, mimeType, tenantId, unitId, leaseId) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        v
      );
    }

    return successResponse(res, { count: values.length, message: `${values.length} file(s) uploaded` }, 201);
  } catch (err) {
    console.error('[uploadMultipleDocuments]', err);
    return errorResponse(res, err.message || 'Upload failed', err.status || 500);
  }
};

// DELETE /api/documents/:id
const deleteDocument = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [[doc]] = await db.query('SELECT * FROM document WHERE id = ?', [id]);
    if (!doc) return errorResponse(res, 'Document not found', 404);
    deleteFile(doc.fileUrl);
    await db.query('DELETE FROM document WHERE id = ?', [id]);
    return successResponse(res, { message: 'Document deleted' });
  } catch (err) {
    console.error('[deleteDocument]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

module.exports = { getDocuments, getDocument, uploadSingleDocument, uploadMultipleDocuments, deleteDocument };