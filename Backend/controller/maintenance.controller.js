const db = require('../utils/db');
const { successResponse, errorResponse, paginate } = require('../utils/helper');
const { generateMaintenanceRef } = require('../utils/generator');


// GET /api/maintenance
const getMaintenanceRequests = async (req, res) => {
  try {
    const { status, priority, search } = req.query;
    const { skip, take, buildMeta } = paginate(req.query);

    let where = 'WHERE 1=1'; const params = [];
    if (status)   { where += ' AND status = ?';       params.push(status); }
    if (priority) { where += ' AND priority = ?';     params.push(priority); }
    if (search)   { where += ' AND (title LIKE ? OR site LIKE ? OR refId LIKE ?)'; const s = `%${search}%`; params.push(s, s, s); }

    const [[{ total }]] = await db.query(`SELECT COUNT(*) AS total FROM maintenancerequest ${where}`, params);
    const [requests] = await db.query(
      `SELECT * FROM maintenancerequest ${where} ORDER BY FIELD(priority,'urgent','high','normal','low'), createdAt DESC LIMIT ? OFFSET ?`,
      [...params, take, skip]
    );

    return successResponse(res, requests, 200, buildMeta(total));
  } catch (err) {
    console.error('[getMaintenanceRequests]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// GET /api/maintenance/:id
const getMaintenanceRequest = async (req, res) => {
  try {
    const [[request]] = await db.query('SELECT * FROM maintenancerequest WHERE id = ?', [parseInt(req.params.id)]);
    if (!request) return errorResponse(res, 'Maintenance request not found', 404);
    return successResponse(res, request);
  } catch (err) {
    console.error('[getMaintenanceRequest]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// POST /api/maintenance
const createMaintenanceRequest = async (req, res) => {
  try {
    const { title, description, site, priority, cost } = req.body;
    if (!title || !description || !site) return errorResponse(res, 'title, description and site are required', 400);

    const validPriorities = ['low', 'normal', 'high', 'urgent'];
    if (priority && !validPriorities.includes(priority)) return errorResponse(res, `priority must be one of: ${validPriorities.join(', ')}`, 400);

    const [result] = await db.query(
      `INSERT INTO maintenancerequest (title, description, site, priority, cost, refId) VALUES (?, ?, ?, ?, ?, ?)`,
      [title, description, site, priority || 'normal', cost ? parseFloat(cost) : null, generateMaintenanceRef()]
    );

    const [[request]] = await db.query('SELECT * FROM maintenancerequest WHERE id = ?', [result.insertId]);
    return successResponse(res, request, 201);
  } catch (err) {
    console.error('[createMaintenanceRequest]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// PUT /api/maintenance/:id
const updateMaintenanceRequest = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [[existing]] = await db.query('SELECT id FROM maintenancerequest WHERE id = ?', [id]);
    if (!existing) return errorResponse(res, 'Maintenance request not found', 404);

    const { title, description, site, priority, status, cost } = req.body;
    const validPriorities = ['low', 'normal', 'high', 'urgent'];
    const validStatuses   = ['pending', 'in_progress', 'resolved'];
    if (priority && !validPriorities.includes(priority)) return errorResponse(res, 'Invalid priority', 400);
    if (status   && !validStatuses.includes(status))     return errorResponse(res, 'Invalid status', 400);

    const fields = []; const params = [];
    if (title       !== undefined) { fields.push('title = ?');       params.push(title); }
    if (description !== undefined) { fields.push('description = ?'); params.push(description); }
    if (site        !== undefined) { fields.push('site = ?');        params.push(site); }
    if (priority    !== undefined) { fields.push('priority = ?');    params.push(priority); }
    if (status      !== undefined) { fields.push('status = ?');      params.push(status); }
    if (cost        !== undefined) { fields.push('cost = ?');        params.push(cost ? parseFloat(cost) : null); }

    if (fields.length === 0) return errorResponse(res, 'No fields to update', 400);
    await db.query(`UPDATE maintenancerequest SET ${fields.join(', ')} WHERE id = ?`, [...params, id]);
    const [[request]] = await db.query('SELECT * FROM maintenancerequest WHERE id = ?', [id]);
    return successResponse(res, request);
  } catch (err) {
    console.error('[updateMaintenanceRequest]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// DELETE /api/maintenance/:id
const deleteMaintenanceRequest = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [[existing]] = await db.query('SELECT id FROM maintenancerequest WHERE id = ?', [id]);
    if (!existing) return errorResponse(res, 'Maintenance request not found', 404);
    await db.query('DELETE FROM maintenancerequest WHERE id = ?', [id]);
    return successResponse(res, { message: 'Maintenance request deleted' });
  } catch (err) {
    console.error('[deleteMaintenanceRequest]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

module.exports = { getMaintenanceRequests, getMaintenanceRequest, createMaintenanceRequest, updateMaintenanceRequest, deleteMaintenanceRequest };