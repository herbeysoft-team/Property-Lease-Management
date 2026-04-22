const db = require('../utils/db');
const { successResponse, errorResponse, paginate } = require('../utils/helper');
const { generateLeaseRef } = require('../utils/generator');
const { isExpiringSoon, daysUntil } = require('../utils/dateUtils');

const shapeLease = (row) => ({
  id: row.id, referenceNo: row.referenceNo, status: row.status,
  startDate: row.startDate, endDate: row.endDate,
  rentAmount: row.rentAmount, paymentFrequency: row.paymentFrequency,
  notes: row.notes, createdAt: row.createdAt, updatedAt: row.updatedAt,
  tenantId: row.tenantId, unitId: row.unitId,
  tenant: row.t_id ? {
    id: row.t_id, firstName: row.firstName, lastName: row.lastName,
    phone: row.phone, email: row.email, tier: row.tier,
  } : undefined,
  unit: row.u_id ? {
    id: row.u_id, identifier: row.identifier,
    property: row.prop_id ? {
      id: row.prop_id, name: row.prop_name, city: row.city, state: row.state, type: row.prop_type,
    } : undefined,
  } : undefined,
});

const LEASE_JOIN = `
  FROM lease l
  JOIN tenant t ON t.id = l.tenantId
  JOIN unit u ON u.id = l.unitId
  JOIN property p ON p.id = u.propertyId
`;

const LEASE_SELECT = `
  SELECT l.*,
    t.id AS t_id, t.firstName, t.lastName, t.phone, t.email, t.tier,
    u.id AS u_id, u.identifier,
    p.id AS prop_id, p.name AS prop_name, p.city, p.state, p.type AS prop_type
`;

// GET /api/leases
const getLeases = async (req, res) => {
  try {
    const { search, status, propertyId, tenantId, unitId, frequency } = req.query;
    const { skip, take, buildMeta } = paginate(req.query);

    let where = 'WHERE 1=1'; const params = [];
    if (status)     { where += ' AND l.status = ?';              params.push(status); }
    if (tenantId)   { where += ' AND l.tenantId = ?';           params.push(parseInt(tenantId)); }
    if (unitId)     { where += ' AND l.unitId = ?';             params.push(parseInt(unitId)); }
    if (frequency)  { where += ' AND l.paymentFrequency = ?';   params.push(frequency); }
    if (propertyId) { where += ' AND u.propertyId = ?';         params.push(parseInt(propertyId)); }
    if (search)     { where += ' AND (l.referenceNo LIKE ? OR t.firstName LIKE ? OR t.lastName LIKE ?)'; const s = `%${search}%`; params.push(s, s, s); }

    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total ${LEASE_JOIN} ${where}`, params
    );

    const [rows] = await db.query(
      `${LEASE_SELECT} ${LEASE_JOIN} ${where} ORDER BY l.createdAt DESC LIMIT ? OFFSET ?`,
      [...params, take, skip]
    );

    const leases = rows.map(r => ({
      ...shapeLease(r),
      daysRemaining: daysUntil(r.endDate),
      expiringSoon:  isExpiringSoon(r.endDate),
    }));

    return successResponse(res, leases, 200, buildMeta(total));
  } catch (err) {
    console.error('[getLeases]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// GET /api/leases/expiring  ← cached
const getExpiringLeases = async (req, res) => {
  try {
    const days = parseInt(req.query.days) || 30;

    const data = await withCache(KEYS.expiringLeases(days), TTL.EXPIRING_LEASES, async () => {
      const future = new Date();
      future.setDate(future.getDate() + days);

      const [rows] = await db.query(
        `${LEASE_SELECT} ${LEASE_JOIN}
         WHERE l.status = 'active' AND l.endDate >= NOW() AND l.endDate <= ?
         ORDER BY l.endDate ASC`,
        [future]
      );

      return rows.map(r => ({ ...shapeLease(r), daysRemaining: daysUntil(r.endDate) }));
    });

    return successResponse(res, data);
  } catch (err) {
    console.error('[getExpiringLeases]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// GET /api/leases/:id
const getLease = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [rows] = await db.query(`${LEASE_SELECT} ${LEASE_JOIN} WHERE l.id = ?`, [id]);
    if (!rows.length) return errorResponse(res, 'Lease not found', 404);

    const lease = shapeLease(rows[0]);
    const [payments] = await db.query(`SELECT * FROM payment WHERE leaseId = ? ORDER BY dateIssued DESC`, [id]);
    const [invoices] = await db.query(`SELECT * FROM invoice WHERE leaseId = ? ORDER BY dueDate DESC`, [id]);
    const [documents] = await db.query(`SELECT * FROM document WHERE leaseId = ?`, [id]);

    return successResponse(res, {
      ...lease,
      payments, invoices, documents,
      daysRemaining: daysUntil(rows[0].endDate),
      expiringSoon:  isExpiringSoon(rows[0].endDate),
    });
  } catch (err) {
    console.error('[getLease]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// POST /api/leases
const createLease = async (req, res) => {
  try {
    const { tenantId, unitId, startDate, endDate, rentAmount, paymentFrequency, notes } = req.body;
    if (!tenantId || !unitId || !startDate || !endDate || !rentAmount || !paymentFrequency) {
      return errorResponse(res, 'All required fields must be provided', 400);
    }
    if (new Date(startDate) >= new Date(endDate)) return errorResponse(res, 'endDate must be after startDate', 400);

    const [[tenant]] = await db.query('SELECT id FROM tenant WHERE id = ?', [parseInt(tenantId)]);
    if (!tenant) return errorResponse(res, 'Tenant not found', 404);

    const [[unit]] = await db.query('SELECT * FROM unit WHERE id = ?', [parseInt(unitId)]);
    if (!unit) return errorResponse(res, 'Unit not found', 404);

    const [[{ active }]] = await db.query(
      `SELECT COUNT(*) AS active FROM lease WHERE unitId = ? AND status = 'active'`, [parseInt(unitId)]
    );
    if (active > 0) return errorResponse(res, 'This unit already has an active lease', 409);

    let referenceNo = generateLeaseRef();
    while (true) {
      const [[exist]] = await db.query('SELECT id FROM lease WHERE referenceNo = ?', [referenceNo]);
      if (!exist) break;
      referenceNo = generateLeaseRef();
    }

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      const [result] = await conn.query(
        `INSERT INTO lease (referenceNo, tenantId, unitId, startDate, endDate, rentAmount, paymentFrequency, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [referenceNo, parseInt(tenantId), parseInt(unitId), new Date(startDate), new Date(endDate),
         parseFloat(rentAmount), paymentFrequency, notes || null]
      );
      await conn.query(`UPDATE unit SET status = 'occupied' WHERE id = ?`, [parseInt(unitId)]);
      await conn.commit();

      const [rows] = await db.query(`${LEASE_SELECT} ${LEASE_JOIN} WHERE l.id = ?`, [result.insertId]);
      return successResponse(res, shapeLease(rows[0]), 201);
    } catch (err) {
      await conn.rollback(); throw err;
    } finally {
      conn.release();
    }
  } catch (err) {
    console.error('[createLease]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// PUT /api/leases/:id
const updateLease = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [[lease]] = await db.query(
      `SELECT l.*, u.propertyId FROM lease l JOIN unit u ON u.id = l.unitId WHERE l.id = ?`, [id]
    );
    if (!lease) return errorResponse(res, 'Lease not found', 404);

    const { startDate, endDate, rentAmount, paymentFrequency, status, notes } = req.body;
    const fields = []; const params = [];
    if (startDate        !== undefined) { fields.push('startDate = ?');         params.push(new Date(startDate)); }
    if (endDate          !== undefined) { fields.push('endDate = ?');           params.push(new Date(endDate)); }
    if (rentAmount       !== undefined) { fields.push('rentAmount = ?');        params.push(parseFloat(rentAmount)); }
    if (paymentFrequency !== undefined) { fields.push('paymentFrequency = ?');  params.push(paymentFrequency); }
    if (status           !== undefined) { fields.push('status = ?');             params.push(status); }
    if (notes            !== undefined) { fields.push('notes = ?');              params.push(notes); }

    if (fields.length === 0) return errorResponse(res, 'No fields to update', 400);

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query(`UPDATE lease SET ${fields.join(', ')} WHERE id = ?`, [...params, id]);
      if (status === 'terminated' || status === 'expired') {
        await conn.query(`UPDATE unit SET status = 'vacant' WHERE id = ?`, [lease.unitId]);
      }
      await conn.commit();
    } catch (err) {
      await conn.rollback(); throw err;
    } finally {
      conn.release();
    }

    const [rows] = await db.query(`${LEASE_SELECT} ${LEASE_JOIN} WHERE l.id = ?`, [id]);
    return successResponse(res, shapeLease(rows[0]));
  } catch (err) {
    console.error('[updateLease]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// DELETE /api/leases/:id
const deleteLease = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [[lease]] = await db.query(
      `SELECT l.*, u.propertyId FROM lease l JOIN unit u ON u.id = l.unitId WHERE l.id = ?`, [id]
    );
    if (!lease) return errorResponse(res, 'Lease not found', 404);
    if (lease.status === 'active') return errorResponse(res, 'Cannot delete an active lease. Terminate it first.', 400);

    await db.query('DELETE FROM lease WHERE id = ?', [id]);
    return successResponse(res, { message: 'Lease deleted' });
  } catch (err) {
    console.error('[deleteLease]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

module.exports = { getLeases, getExpiringLeases, getLease, createLease, updateLease, deleteLease };