const db = require('../utils/db');
const { successResponse, errorResponse, paginate } = require('../utils/helper');
const { generateInvoiceNo } = require('../utils/generator');
const { isOverdue } = require('../utils/dateUtils');

const INVOICE_SELECT = `
  SELECT i.*,
    l.referenceNo, l.tenantId, l.unitId,
    t.id AS t_id, t.firstName, t.lastName, t.phone,
    u.id AS u_id, u.identifier,
    p.id AS prop_id, p.name AS prop_name
  FROM invoice i
  JOIN lease l ON l.id = i.leaseId
  JOIN tenant t ON t.id = l.tenantId
  JOIN unit u ON u.id = l.unitId
  JOIN property p ON p.id = u.propertyId
`;

const shapeInvoice = (row, payments = []) => ({
  id: row.id, invoiceNo: row.invoiceNo, leaseId: row.leaseId,
  amount: row.amount, dueDate: row.dueDate, status: row.status,
  notes: row.notes, createdAt: row.createdAt, updatedAt: row.updatedAt,
  isOverdue: row.status === 'pending' && isOverdue(row.dueDate),
  payments,
  lease: {
    referenceNo: row.referenceNo,
    tenant: { id: row.t_id, firstName: row.firstName, lastName: row.lastName, phone: row.phone },
    unit: { id: row.u_id, identifier: row.identifier, property: { id: row.prop_id, name: row.prop_name } },
  },
});

// GET /api/invoices
const getInvoices = async (req, res) => {
  try {
    const { leaseId, tenantId, status } = req.query;
    const { skip, take, buildMeta } = paginate(req.query);

    let where = 'WHERE 1=1'; const params = [];
    if (status)   { where += ' AND i.status = ?';     params.push(status); }
    if (leaseId)  { where += ' AND i.leaseId = ?';   params.push(parseInt(leaseId)); }
    if (tenantId) { where += ' AND l.tenantId = ?';  params.push(parseInt(tenantId)); }

    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total FROM invoice i JOIN lease l ON l.id = i.leaseId ${where}`, params
    );

    const [rows] = await db.query(
      `${INVOICE_SELECT} ${where} ORDER BY i.createdAt DESC LIMIT ? OFFSET ?`,
      [...params, take, skip]
    );

    return successResponse(res, rows.map(r => shapeInvoice(r)), 200, buildMeta(total));
  } catch (err) {
    console.error('[getInvoices]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// GET /api/invoices/:id
const getInvoice = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [rows] = await db.query(`${INVOICE_SELECT} WHERE i.id = ?`, [id]);
    if (!rows.length) return errorResponse(res, 'Invoice not found', 404);

    const [payments] = await db.query('SELECT * FROM payment WHERE invoiceId = ?', [id]);
    return successResponse(res, shapeInvoice(rows[0], payments));
  } catch (err) {
    console.error('[getInvoice]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// POST /api/invoices
const createInvoice = async (req, res) => {
  try {
    const { leaseId, amount, dueDate, notes } = req.body;
    if (!leaseId || !amount || !dueDate) return errorResponse(res, 'leaseId, amount and dueDate are required', 400);

    const [[lease]] = await db.query('SELECT id, status FROM lease WHERE id = ?', [parseInt(leaseId)]);
    if (!lease) return errorResponse(res, 'Lease not found', 404);
    if (lease.status !== 'active') return errorResponse(res, 'Can only create invoices for active leases', 400);

    let invoiceNo = generateInvoiceNo();
    while (true) {
      const [[exist]] = await db.query('SELECT id FROM invoice WHERE invoiceNo = ?', [invoiceNo]);
      if (!exist) break;
      invoiceNo = generateInvoiceNo();
    }

    const [result] = await db.query(
      `INSERT INTO invoice (invoiceNo, leaseId, amount, dueDate, notes) VALUES (?, ?, ?, ?, ?)`,
      [invoiceNo, parseInt(leaseId), parseFloat(amount), new Date(dueDate), notes || null]
    );

    const [rows] = await db.query(`${INVOICE_SELECT} WHERE i.id = ?`, [result.insertId]);
    return successResponse(res, shapeInvoice(rows[0]), 201);
  } catch (err) {
    console.error('[createInvoice]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// PUT /api/invoices/:id
const updateInvoice = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [[existing]] = await db.query('SELECT id FROM invoice WHERE id = ?', [id]);
    if (!existing) return errorResponse(res, 'Invoice not found', 404);

    const { amount, dueDate, status, notes } = req.body;
    const fields = []; const params = [];
    if (amount  !== undefined) { fields.push('amount = ?');   params.push(parseFloat(amount)); }
    if (dueDate !== undefined) { fields.push('dueDate = ?'); params.push(new Date(dueDate)); }
    if (status  !== undefined) { fields.push('status = ?');   params.push(status); }
    if (notes   !== undefined) { fields.push('notes = ?');    params.push(notes); }

    if (fields.length === 0) return errorResponse(res, 'No fields to update', 400);
    await db.query(`UPDATE invoice SET ${fields.join(', ')} WHERE id = ?`, [...params, id]);

    const [rows] = await db.query(`${INVOICE_SELECT} WHERE i.id = ?`, [id]);
    return successResponse(res, shapeInvoice(rows[0]));
  } catch (err) {
    console.error('[updateInvoice]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// DELETE /api/invoices/:id
const deleteInvoice = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [[invoice]] = await db.query('SELECT id FROM invoice WHERE id = ?', [id]);
    if (!invoice) return errorResponse(res, 'Invoice not found', 404);

    const [[{ linked }]] = await db.query('SELECT COUNT(*) AS linked FROM payment WHERE invoiceId = ?', [id]);
    if (linked > 0) return errorResponse(res, 'Cannot delete an invoice with linked payments', 400);

    await db.query('DELETE FROM invoice WHERE id = ?', [id]);
    return successResponse(res, { message: 'Invoice deleted' });
  } catch (err) {
    console.error('[deleteInvoice]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// POST /api/invoices/:id/mark-paid
const markInvoicePaid = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [[invoice]] = await db.query('SELECT id FROM invoice WHERE id = ?', [id]);
    if (!invoice) return errorResponse(res, 'Invoice not found', 404);
    await db.query(`UPDATE invoice SET status = 'paid' WHERE id = ?`, [id]);
    const [rows] = await db.query(`${INVOICE_SELECT} WHERE i.id = ?`, [id]);
    return successResponse(res, shapeInvoice(rows[0]));
  } catch (err) {
    console.error('[markInvoicePaid]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

module.exports = { getInvoices, getInvoice, createInvoice, updateInvoice, deleteInvoice, markInvoicePaid };