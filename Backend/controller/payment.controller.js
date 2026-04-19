const prisma = require('../config/prisma');
const { successResponse, errorResponse, paginate } = require('../utils/helper');
const { generateReceiptNo, generateTransactionId } = require('../utils/generator');

const PAYMENT_INCLUDE = {
  lease: {
    include: {
      tenant: { select: { id: true, firstName: true, lastName: true, phone: true } },
      unit: { include: { property: { select: { id: true, name: true, city: true } } } },
    },
  },
  invoice: { select: { id: true, invoiceNo: true, dueDate: true } },
};

// GET /api/payments
const getPayments = async (req, res) => {
  try {
    const { leaseId, tenantId, status, category, search } = req.query;
    const { skip, take, buildMeta } = paginate(req.query);

    const where = {};
    if (status) where.status = status;
    if (category) where.category = category;
    if (leaseId) where.leaseId = parseInt(leaseId);
    if (tenantId) where.lease = { tenantId: parseInt(tenantId) };
    if (search) {
      where.OR = [
        { receiptNo: { contains: search } },
        { transactionId: { contains: search } },
        { lease: { tenant: { firstName: { contains: search } } } },
        { lease: { tenant: { lastName: { contains: search } } } },
      ];
    }

    const [payments, total] = await Promise.all([
      prisma.payment.findMany({
        where,
        skip,
        take,
        include: PAYMENT_INCLUDE,
        orderBy: { dateIssued: 'desc' },
      }),
      prisma.payment.count({ where }),
    ]);

    return successResponse(res, payments, 200, buildMeta(total));
  } catch (err) {
    console.error('[getPayments]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// GET /api/payments/:id
const getPayment = async (req, res) => {
  try {
    const payment = await prisma.payment.findUnique({
      where: { id: parseInt(req.params.id) },
      include: PAYMENT_INCLUDE,
    });
    if (!payment) return errorResponse(res, 'Payment not found', 404);
    return successResponse(res, payment);
  } catch (err) {
    console.error('[getPayment]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// POST /api/payments
const createPayment = async (req, res) => {
  try {
    const { leaseId, invoiceId, amount, category, description, dateIssued, status } = req.body;

    if (!leaseId || !amount || !category) {
      return errorResponse(res, 'leaseId, amount and category are required', 400);
    }

    const validCategories = ['rent', 'service_charge', 'maintenance', 'security_levy', 'other'];
    if (!validCategories.includes(category)) {
      return errorResponse(res, `category must be one of: ${validCategories.join(', ')}`, 400);
    }

    const lease = await prisma.lease.findUnique({ where: { id: parseInt(leaseId) } });
    if (!lease) return errorResponse(res, 'Lease not found', 404);

    // Validate invoice if provided
    if (invoiceId) {
      const invoice = await prisma.invoice.findUnique({ where: { id: parseInt(invoiceId) } });
      if (!invoice) return errorResponse(res, 'Invoice not found', 404);
      if (invoice.leaseId !== parseInt(leaseId)) {
        return errorResponse(res, 'Invoice does not belong to this lease', 400);
      }
    }

    // Generate unique receipt & transaction IDs
    let receiptNo = generateReceiptNo();
    while (await prisma.payment.findUnique({ where: { receiptNo } })) {
      receiptNo = generateReceiptNo();
    }

    let transactionId = generateTransactionId();
    while (await prisma.payment.findUnique({ where: { transactionId } })) {
      transactionId = generateTransactionId();
    }

    const payment = await prisma.payment.create({
      data: {
        receiptNo,
        transactionId,
        leaseId: parseInt(leaseId),
        invoiceId: invoiceId ? parseInt(invoiceId) : null,
        amount: parseFloat(amount),
        category,
        description: description || null,
        dateIssued: dateIssued ? new Date(dateIssued) : new Date(),
        status: status || 'cleared',
      },
      include: PAYMENT_INCLUDE,
    });

    // Auto-mark linked invoice as paid if full amount
    if (invoiceId) {
      const invoice = await prisma.invoice.findUnique({ where: { id: parseInt(invoiceId) } });
      if (invoice && parseFloat(invoice.amount) <= parseFloat(amount)) {
        await prisma.invoice.update({
          where: { id: parseInt(invoiceId) },
          data: { status: 'paid' },
        });
      }
    }

    return successResponse(res, payment, 201);
  } catch (err) {
    console.error('[createPayment]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// PUT /api/payments/:id  (update status or description only)
const updatePayment = async (req, res) => {
  try {
    const { status, description } = req.body;

    const payment = await prisma.payment.update({
      where: { id: parseInt(req.params.id) },
      data: {
        ...(status && { status }),
        ...(description !== undefined && { description }),
      },
    });

    return successResponse(res, payment);
  } catch (err) {
    if (err.code === 'P2025') return errorResponse(res, 'Payment not found', 404);
    console.error('[updatePayment]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// DELETE /api/payments/:id
const deletePayment = async (req, res) => {
  try {
    await prisma.payment.delete({ where: { id: parseInt(req.params.id) } });
    return successResponse(res, { message: 'Payment deleted' });
  } catch (err) {
    if (err.code === 'P2025') return errorResponse(res, 'Payment not found', 404);
    console.error('[deletePayment]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// GET /api/payments/:id/receipt  — receipt data for PDF generation
const getReceiptData = async (req, res) => {
  try {
    const payment = await prisma.payment.findUnique({
      where: { id: parseInt(req.params.id) },
      include: {
        lease: {
          include: {
            tenant: true,
            unit: { include: { property: true } },
          },
        },
        invoice: true,
      },
    });

    if (!payment) return errorResponse(res, 'Payment not found', 404);

    const { lease } = payment;
    const receipt = {
      receiptNo: payment.receiptNo,
      transactionId: payment.transactionId,
      dateIssued: payment.dateIssued,
      amount: payment.amount,
      amountInWords: numberToWords(parseFloat(payment.amount)),
      category: payment.category,
      description: payment.description,
      status: payment.status,
      tenant: {
        name: `${lease.tenant.firstName} ${lease.tenant.lastName}`,
        phone: lease.tenant.phone,
        email: lease.tenant.email,
      },
      property: lease.unit.property.name,
      duration: lease.paymentFrequency,
      unit: lease.unit.identifier,
      leasePeriod: {
        start: lease.startDate,
        end: lease.endDate,
        referenceNo: lease.referenceNo,
      },
      company: {
        name: 'Okolotz Multibiz Company Ltd.',
        address: '42 Victoria Island Business District, Lagos State, Nigeria',
        contact: 'contact@okolotz.com.ng',
      },
    };

    return successResponse(res, receipt);
  } catch (err) {
    console.error('[getReceiptData]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// Minimal number-to-words for Nigerian Naira amounts
const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

const numberToWords = (num) => {
  if (num === 0) return 'Zero Naira Only';
  const convert = (n) => {
    if (n < 20) return ones[n];
    if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '');
    if (n < 1000) return ones[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' ' + convert(n % 100) : '');
    if (n < 1000000) return convert(Math.floor(n / 1000)) + ' Thousand' + (n % 1000 ? ' ' + convert(n % 1000) : '');
    if (n < 1000000000) return convert(Math.floor(n / 1000000)) + ' Million' + (n % 1000000 ? ' ' + convert(n % 1000000) : '');
    return convert(Math.floor(n / 1000000000)) + ' Billion' + (n % 1000000000 ? ' ' + convert(n % 1000000000) : '');
  };
  const intPart = Math.floor(num);
  return `${convert(intPart)} Naira Only`;
};

module.exports = { getPayments, getPayment, createPayment, updatePayment, deletePayment, getReceiptData };