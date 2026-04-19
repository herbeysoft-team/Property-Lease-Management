const prisma = require('../config/prisma');
const { successResponse, errorResponse, paginate } = require('../utils/helper');
const { generateInvoiceNo } = require('../utils/generator');
const { isOverdue } = require('../utils/dateUtils');

// GET /api/invoices
const getInvoices = async (req, res) => {
  try {
    const { leaseId, tenantId, status } = req.query;
    const { skip, take, buildMeta } = paginate(req.query);

    const where = {};
    if (status) where.status = status;
    if (leaseId) where.leaseId = parseInt(leaseId);
    if (tenantId) where.lease = { tenantId: parseInt(tenantId) };

    const [invoices, total] = await Promise.all([
      prisma.invoice.findMany({
        where,
        skip,
        take,
        include: {
          lease: {
            include: {
              tenant: { select: { id: true, firstName: true, lastName: true, phone: true } },
              unit: { include: { property: { select: { id: true, name: true } } } },
            },
          },
          payments: { select: { id: true, receiptNo: true, amount: true, status: true, dateIssued: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.invoice.count({ where }),
    ]);

    // Auto-flag overdue invoices
    const enriched = invoices.map((inv) => ({
      ...inv,
      isOverdue: inv.status === 'pending' && isOverdue(inv.dueDate),
    }));

    return successResponse(res, enriched, 200, buildMeta(total));
  } catch (err) {
    console.error('[getInvoices]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// GET /api/invoices/:id
const getInvoice = async (req, res) => {
  try {
    const invoice = await prisma.invoice.findUnique({
      where: { id: parseInt(req.params.id) },
      include: {
        lease: {
          include: {
            tenant: true,
            unit: { include: { property: true } },
          },
        },
        payments: true,
      },
    });

    if (!invoice) return errorResponse(res, 'Invoice not found', 404);
    return successResponse(res, { ...invoice, isOverdue: invoice.status === 'pending' && isOverdue(invoice.dueDate) });
  } catch (err) {
    console.error('[getInvoice]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// POST /api/invoices
const createInvoice = async (req, res) => {
  try {
    const { leaseId, amount, dueDate, notes } = req.body;

    if (!leaseId || !amount || !dueDate) {
      return errorResponse(res, 'leaseId, amount and dueDate are required', 400);
    }

    const lease = await prisma.lease.findUnique({ where: { id: parseInt(leaseId) } });
    if (!lease) return errorResponse(res, 'Lease not found', 404);
    if (lease.status !== 'active') {
      return errorResponse(res, 'Can only create invoices for active leases', 400);
    }

    let invoiceNo = generateInvoiceNo();
    while (await prisma.invoice.findUnique({ where: { invoiceNo } })) {
      invoiceNo = generateInvoiceNo();
    }

    const invoice = await prisma.invoice.create({
      data: {
        invoiceNo,
        leaseId: parseInt(leaseId),
        amount: parseFloat(amount),
        dueDate: new Date(dueDate),
        notes: notes || null,
      },
      include: {
        lease: {
          include: {
            tenant: { select: { firstName: true, lastName: true } },
            unit: { select: { identifier: true, property: { select: { name: true } } } },
          },
        },
      },
    });

    return successResponse(res, invoice, 201);
  } catch (err) {
    console.error('[createInvoice]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// PUT /api/invoices/:id
const updateInvoice = async (req, res) => {
  try {
    const { amount, dueDate, status, notes } = req.body;

    const invoice = await prisma.invoice.update({
      where: { id: parseInt(req.params.id) },
      data: {
        ...(amount !== undefined && { amount: parseFloat(amount) }),
        ...(dueDate && { dueDate: new Date(dueDate) }),
        ...(status && { status }),
        ...(notes !== undefined && { notes }),
      },
    });

    return successResponse(res, invoice);
  } catch (err) {
    if (err.code === 'P2025') return errorResponse(res, 'Invoice not found', 404);
    console.error('[updateInvoice]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// DELETE /api/invoices/:id
const deleteInvoice = async (req, res) => {
  try {
    const invoice = await prisma.invoice.findUnique({
      where: { id: parseInt(req.params.id) },
      include: { payments: true },
    });
    if (!invoice) return errorResponse(res, 'Invoice not found', 404);
    if (invoice.payments.length > 0) {
      return errorResponse(res, 'Cannot delete an invoice with linked payments', 400);
    }

    await prisma.invoice.delete({ where: { id: parseInt(req.params.id) } });
    return successResponse(res, { message: 'Invoice deleted' });
  } catch (err) {
    if (err.code === 'P2025') return errorResponse(res, 'Invoice not found', 404);
    console.error('[deleteInvoice]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// POST /api/invoices/:id/mark-paid  — convenience endpoint
const markInvoicePaid = async (req, res) => {
  try {
    const invoice = await prisma.invoice.update({
      where: { id: parseInt(req.params.id) },
      data: { status: 'paid' },
    });
    return successResponse(res, invoice);
  } catch (err) {
    if (err.code === 'P2025') return errorResponse(res, 'Invoice not found', 404);
    console.error('[markInvoicePaid]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

module.exports = { getInvoices, getInvoice, createInvoice, updateInvoice, deleteInvoice, markInvoicePaid };