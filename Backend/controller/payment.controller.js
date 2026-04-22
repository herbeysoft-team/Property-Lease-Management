const db = require('../utils/db');
const { successResponse, errorResponse, paginate } = require('../utils/helper');
const { generateReceiptNo, generateTransactionId } = require('../utils/generator');

const PAYMENT_SELECT = `
  SELECT p.*,
    l.referenceNo, l.tenantId, l.unitId,
    t.firstName, t.lastName, t.phone,
    u.identifier,
    pr.id AS prop_id, pr.name AS prop_name, pr.city,
    i.invoiceNo, i.dueDate AS inv_dueDate
  FROM payment p
  JOIN lease l ON l.id = p.leaseId
  JOIN tenant t ON t.id = l.tenantId
  JOIN unit u ON u.id = l.unitId
  JOIN property pr ON pr.id = u.propertyId
  LEFT JOIN invoice i ON i.id = p.invoiceId
`;

const shapePayment = (row) => ({
  id: row.id, receiptNo: row.receiptNo, transactionId: row.transactionId,
  leaseId: row.leaseId, invoiceId: row.invoiceId,
  amount: row.amount, category: row.category, description: row.description,
  dateIssued: row.dateIssued, status: row.status,
  createdAt: row.createdAt, updatedAt: row.updatedAt,
  lease: {
    referenceNo: row.referenceNo,
    tenant: { firstName: row.firstName, lastName: row.lastName, phone: row.phone },
    unit: { identifier: row.identifier, property: { id: row.prop_id, name: row.prop_name, city: row.city } },
  },
  invoice: row.invoiceId ? { id: row.invoiceId, invoiceNo: row.invoiceNo, dueDate: row.inv_dueDate } : null,
});

// GET /api/payments
const getPayments = async (req, res) => {
  try {
    const { leaseId, tenantId, status, category, search } = req.query;
    const { skip, take, buildMeta } = paginate(req.query);

    let where = 'WHERE 1=1'; const params = [];
    if (status)   { where += ' AND p.status = ?';     params.push(status); }
    if (category) { where += ' AND p.category = ?';   params.push(category); }
    if (leaseId)  { where += ' AND p.leaseId = ?';   params.push(parseInt(leaseId)); }
    if (tenantId) { where += ' AND l.tenantId = ?';  params.push(parseInt(tenantId)); }
    if (search)   {
      where += ' AND (p.receiptNo LIKE ? OR p.transactionId LIKE ? OR t.firstName LIKE ? OR t.lastName LIKE ?)';
      const s = `%${search}%`; params.push(s, s, s, s);
    }

    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total FROM payment p JOIN lease l ON l.id = p.leaseId JOIN tenant t ON t.id = l.tenantId ${where}`,
      params
    );

    const [rows] = await db.query(
      `${PAYMENT_SELECT} ${where} ORDER BY p.dateIssued DESC LIMIT ? OFFSET ?`,
      [...params, take, skip]
    );

    return successResponse(res, rows.map(shapePayment), 200, buildMeta(total));
  } catch (err) {
    console.error('[getPayments]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// GET /api/payments/:id
const getPayment = async (req, res) => {
  try {
    const [rows] = await db.query(`${PAYMENT_SELECT} WHERE p.id = ?`, [parseInt(req.params.id)]);
    if (!rows.length) return errorResponse(res, 'Payment not found', 404);
    return successResponse(res, shapePayment(rows[0]));
  } catch (err) {
    console.error('[getPayment]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// POST /api/payments
const createPayment = async (req, res) => {
  try {
    const { leaseId, invoiceId, amount, category, description, dateIssued, status } = req.body;
    if (!leaseId || !amount || !category) return errorResponse(res, 'leaseId, amount and category are required', 400);

    const validCategories = ['rent', 'service_charge', 'maintenance', 'security_levy', 'other'];
    if (!validCategories.includes(category)) return errorResponse(res, `category must be one of: ${validCategories.join(', ')}`, 400);

    const [[lease]] = await db.query('SELECT id FROM lease WHERE id = ?', [parseInt(leaseId)]);
    if (!lease) return errorResponse(res, 'Lease not found', 404);

    if (invoiceId) {
      const [[inv]] = await db.query('SELECT id, leaseId FROM invoice WHERE id = ?', [parseInt(invoiceId)]);
      if (!inv) return errorResponse(res, 'Invoice not found', 404);
      if (inv.leaseId !== parseInt(leaseId)) return errorResponse(res, 'Invoice does not belong to this lease', 400);
    }

    let receiptNo = generateReceiptNo();
    while (true) { const [[e]] = await db.query('SELECT id FROM payment WHERE receiptNo = ?', [receiptNo]); if (!e) break; receiptNo = generateReceiptNo(); }

    let transactionId = generateTransactionId();
    while (true) { const [[e]] = await db.query('SELECT id FROM payment WHERE transactionId = ?', [transactionId]); if (!e) break; transactionId = generateTransactionId(); }

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      const [result] = await conn.query(
        `INSERT INTO payment (receiptNo, transactionId, leaseId, invoiceId, amount, category, description, dateIssued, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [receiptNo, transactionId, parseInt(leaseId), invoiceId ? parseInt(invoiceId) : null,
         parseFloat(amount), category, description || null,
         dateIssued ? new Date(dateIssued) : new Date(), status || 'cleared']
      );

      // Auto-close invoice if fully paid
      if (invoiceId) {
        const [[inv]] = await conn.query('SELECT amount FROM invoice WHERE id = ?', [parseInt(invoiceId)]);
        if (inv && parseFloat(inv.amount) <= parseFloat(amount)) {
          await conn.query(`UPDATE invoice SET status = 'paid' WHERE id = ?`, [parseInt(invoiceId)]);
        }
      }

      await conn.commit();

      const [rows] = await db.query(`${PAYMENT_SELECT} WHERE p.id = ?`, [result.insertId]);
      return successResponse(res, shapePayment(rows[0]), 201);
    } catch (err) {
      await conn.rollback(); throw err;
    } finally {
      conn.release();
    }
  } catch (err) {
    console.error('[createPayment]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// PUT /api/payments/:id
const updatePayment = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [[existing]] = await db.query('SELECT id FROM payment WHERE id = ?', [id]);
    if (!existing) return errorResponse(res, 'Payment not found', 404);

    const { status, description } = req.body;
    const fields = []; const params = [];
    if (status      !== undefined) { fields.push('status = ?');      params.push(status); }
    if (description !== undefined) { fields.push('description = ?'); params.push(description); }
    if (fields.length === 0) return errorResponse(res, 'No fields to update', 400);

    await db.query(`UPDATE payment SET ${fields.join(', ')} WHERE id = ?`, [...params, id]);
    const [rows] = await db.query(`${PAYMENT_SELECT} WHERE p.id = ?`, [id]);
    return successResponse(res, shapePayment(rows[0]));
  } catch (err) {
    console.error('[updatePayment]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// DELETE /api/payments/:id
const deletePayment = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [[existing]] = await db.query('SELECT id FROM payment WHERE id = ?', [id]);
    if (!existing) return errorResponse(res, 'Payment not found', 404);
    await db.query('DELETE FROM payment WHERE id = ?', [id]);
    return successResponse(res, { message: 'Payment deleted' });
  } catch (err) {
    console.error('[deletePayment]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// GET /api/payments/:id/receipt
const getReceiptData = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [rows] = await db.query(
      `SELECT p.*, l.referenceNo, l.startDate, l.endDate, l.paymentFrequency,
         t.firstName, t.lastName, t.phone, t.email,
         u.identifier, pr.name AS prop_name, pr.address, pr.city
       FROM payment p
       JOIN lease l ON l.id = p.leaseId
       JOIN tenant t ON t.id = l.tenantId
       JOIN unit u ON u.id = l.unitId
       JOIN property pr ON pr.id = u.propertyId
       WHERE p.id = ?`,
      [id]
    );
    if (!rows.length) return errorResponse(res, 'Payment not found', 404);

    const r = rows[0];
    return successResponse(res, {
      receiptNo:     r.receiptNo,
      transactionId: r.transactionId,
      dateIssued:    r.dateIssued,
      amount:        r.amount,
      amountInWords: numberToWords(parseFloat(r.amount)),
      category:      r.category,
      description:   r.description,
      status:        r.status,
      tenant: { name: `${r.firstName} ${r.lastName}`, phone: r.phone, email: r.email },
      property: r.prop_name,
      duration: r.paymentFrequency,
      unit: r.identifier,
      leasePeriod: { start: r.startDate, end: r.endDate, referenceNo: r.referenceNo },
      company: { name: 'Okolotz Multibiz Company Ltd.', address: 'No. 17, Okolo Compound, Idi-Ape, Ilorin, Kwara State.', contact: 'admin@okolobiz.app' },
    });
  } catch (err) {
    console.error('[getReceiptData]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

const ONES = ['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'];
const TENS = ['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];
const convert = (n) => {
  if (n < 20)         return ONES[n];
  if (n < 100)        return TENS[Math.floor(n/10)] + (n%10 ? ' ' + ONES[n%10] : '');
  if (n < 1000)       return ONES[Math.floor(n/100)] + ' Hundred' + (n%100 ? ' ' + convert(n%100) : '');
  if (n < 1_000_000)  return convert(Math.floor(n/1000)) + ' Thousand' + (n%1000 ? ' ' + convert(n%1000) : '');
  if (n < 1_000_000_000) return convert(Math.floor(n/1_000_000)) + ' Million' + (n%1_000_000 ? ' ' + convert(n%1_000_000) : '');
  return convert(Math.floor(n/1_000_000_000)) + ' Billion' + (n%1_000_000_000 ? ' ' + convert(n%1_000_000_000) : '');
};
const numberToWords = (num) => num === 0 ? 'Zero Naira Only' : `${convert(Math.floor(num))} Naira Only`;

module.exports = { getPayments, getPayment, createPayment, updatePayment, deletePayment, getReceiptData };