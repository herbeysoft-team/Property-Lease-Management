const db = require('../utils/db');
const { successResponse, errorResponse, paginate } = require('../utils/helper');

// GET /api/tenants
const getTenants = async (req, res) => {
  try {
    const { search, tier } = req.query;
    const { skip, take, buildMeta } = paginate(req.query);

    let where = 'WHERE 1=1'; const params = [];
    if (tier)   { where += ' AND t.tier = ?'; params.push(tier); }
    if (search) {
      where += ' AND (t.firstName LIKE ? OR t.lastName LIKE ? OR t.email LIKE ? OR t.phone LIKE ? OR t.company LIKE ?)';
      const s = `%${search}%`;
      params.push(s, s, s, s, s);
    }

    const [[{ total }]] = await db.query(`SELECT COUNT(*) AS total FROM tenant t ${where}`, params);

    const [tenants] = await db.query(
      `SELECT t.* FROM tenant t ${where} ORDER BY t.createdAt DESC LIMIT ? OFFSET ?`,
      [...params, take, skip]
    );

    // Attach active lease for each tenant
    if (tenants.length > 0) {
      const ids = tenants.map(t => t.id);
      const [leases] = await db.query(
        `SELECT l.id, l.tenantId, l.referenceNo, l.status, l.endDate, l.rentAmount,
                u.identifier, p.name AS prop_name, p.city
         FROM lease l
         JOIN unit u ON u.id = l.unitId
         JOIN property p ON p.id = u.propertyId
         WHERE l.tenantId IN (?) AND l.status = 'active'`,
        [ids]
      );

      const leaseMap = {};
      leases.forEach(l => {
        if (!leaseMap[l.tenantId]) leaseMap[l.tenantId] = [];
        leaseMap[l.tenantId].push({
          id: l.id, referenceNo: l.referenceNo, status: l.status,
          endDate: l.endDate, rentAmount: l.rentAmount,
          unit: { identifier: l.identifier, property: { name: l.prop_name, city: l.city } },
        });
      });

      tenants.forEach(t => { t.leases = leaseMap[t.id] || []; });
    }

    return successResponse(res, tenants, 200, buildMeta(total));
  } catch (err) {
    console.error('[getTenants]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// GET /api/tenants/:id
const getTenant = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [[tenant]] = await db.query('SELECT * FROM tenant WHERE id = ?', [id]);
    if (!tenant) return errorResponse(res, 'Tenant not found', 404);

    const [leases] = await db.query(
      `SELECT l.*,
         u.id AS unitId, u.identifier, u.floor,
         p.id AS prop_id, p.name AS prop_name, p.address, p.city, p.state, p.type
       FROM lease l
       JOIN unit u ON u.id = l.unitId
       JOIN property p ON p.id = u.propertyId
       WHERE l.tenantId = ? ORDER BY l.createdAt DESC`,
      [id]
    );

    // Attach payments and invoices to each lease
    for (const l of leases) {
      const [payments] = await db.query(
        `SELECT * FROM payment WHERE leaseId = ? ORDER BY dateIssued DESC LIMIT 10`, [l.id]
      );
      const [invoices] = await db.query(
        `SELECT * FROM invoice WHERE leaseId = ? ORDER BY dueDate DESC LIMIT 5`, [l.id]
      );
      l.unit     = { id: l.unitId, identifier: l.identifier, floor: l.floor, property: { id: l.prop_id, name: l.prop_name, address: l.address, city: l.city, state: l.state, type: l.type } };
      l.payments = payments;
      l.invoices = invoices;
    }

    const [documents] = await db.query('SELECT * FROM document WHERE tenantId = ?', [id]);
    tenant.leases    = leases;
    tenant.documents = documents;

    return successResponse(res, tenant);
  } catch (err) {
    console.error('[getTenant]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// POST /api/tenants
const createTenant = async (req, res) => {
  try {
    const { firstName, lastName, email, phone, nin, occupation, company, address, tier } = req.body;
    if (!firstName || !lastName || !phone) return errorResponse(res, 'firstName, lastName and phone are required', 400);

    const [result] = await db.query(
      `INSERT INTO tenant (firstName, lastName, email, phone, nin, occupation, company, address, tier)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [firstName, lastName, email ? email.toLowerCase() : null, phone, nin || null,
       occupation || null, company || null, address || null, tier || 'standard']
    );

    const [[tenant]] = await db.query('SELECT * FROM tenant WHERE id = ?', [result.insertId]);
    return successResponse(res, tenant, 201);
  } catch (err) {
    console.error('[createTenant]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// PUT /api/tenant/:id
const updateTenant = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [[existing]] = await db.query('SELECT id FROM tenant WHERE id = ?', [id]);
    if (!existing) return errorResponse(res, 'Tenant not found', 404);

    const { firstName, lastName, email, phone, nin, occupation, company, address, tier } = req.body;
    const fields = []; const params = [];
    if (firstName   !== undefined) { fields.push('firstName = ?');  params.push(firstName); }
    if (lastName    !== undefined) { fields.push('lastName = ?');   params.push(lastName); }
    if (email       !== undefined) { fields.push('email = ?');       params.push(email ? email.toLowerCase() : null); }
    if (phone       !== undefined) { fields.push('phone = ?');       params.push(phone); }
    if (nin         !== undefined) { fields.push('nin = ?');         params.push(nin); }
    if (occupation  !== undefined) { fields.push('occupation = ?');  params.push(occupation); }
    if (company     !== undefined) { fields.push('company = ?');     params.push(company); }
    if (address     !== undefined) { fields.push('address = ?');     params.push(address); }
    if (tier        !== undefined) { fields.push('tier = ?');        params.push(tier); }

    if (fields.length === 0) return errorResponse(res, 'No fields to update', 400);
    await db.query(`UPDATE tenant SET ${fields.join(', ')} WHERE id = ?`, [...params, id]);
    const [[tenant]] = await db.query('SELECT * FROM tenant WHERE id = ?', [id]);
    return successResponse(res, tenant);
  } catch (err) {
    console.error('[updateTenant]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// DELETE /api/tenants/:id
const deleteTenant = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [[tenant]] = await db.query('SELECT id FROM tenant WHERE id = ?', [id]);
    if (!tenant) return errorResponse(res, 'Tenant not found', 404);

    const [[{ active }]] = await db.query(
      `SELECT COUNT(*) AS active FROM lease WHERE tenantId = ? AND status = 'active'`, [id]
    );
    if (active > 0) return errorResponse(res, 'Cannot delete a tenant with an active lease', 400);

    await db.query('DELETE FROM tenant WHERE id = ?', [id]);
    return successResponse(res, { message: 'Tenant deleted successfully' });
  } catch (err) {
    console.error('[deleteTenant]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// GET /api/tenants/:id/payments
const getTenantPaymentHistory = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { skip, take, buildMeta } = paginate(req.query);

    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total FROM payment p JOIN lease l ON l.id = p.leaseId WHERE l.tenantId = ?`, [id]
    );

    const [payments] = await db.query(
      `SELECT p.*, l.referenceNo, u.identifier, pr.name AS prop_name
       FROM payment p
       JOIN lease l ON l.id = p.leaseId
       JOIN unit u ON u.id = l.unitId
       JOIN property pr ON pr.id = u.propertyId
       WHERE l.tenantId = ?
       ORDER BY p.dateIssued DESC LIMIT ? OFFSET ?`,
      [id, take, skip]
    );

    const shaped = payments.map(p => ({
      ...p,
      lease: { referenceNo: p.referenceNo, unit: { identifier: p.identifier, property: { name: p.prop_name } } },
    }));

    return successResponse(res, shaped, 200, buildMeta(total));
  } catch (err) {
    console.error('[getTenantPaymentHistory]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

module.exports = { getTenants, getTenant, createTenant, updateTenant, deleteTenant, getTenantPaymentHistory };