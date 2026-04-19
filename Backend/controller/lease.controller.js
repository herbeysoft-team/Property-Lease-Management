const prisma = require('../config/prisma');
const { successResponse, errorResponse, paginate } = require('../utils/helper');
const { generateLeaseRef } = require('../utils/generator');
const { isExpiringSoon, daysUntil } = require('../utils/dateUtils');

const LEASE_INCLUDE = {
  tenant: { select: { id: true, firstName: true, lastName: true, phone: true, email: true, tier: true } },
  unit: {
    include: {
      property: { select: { id: true, name: true, city: true, state: true, type: true } },
    },
  },
};

// GET /api/leases
const getLeases = async (req, res) => {
  try {
    const { search, status, propertyId, tenantId, unitId, frequency } = req.query;
    const { skip, take, buildMeta } = paginate(req.query);

    const where = {};
    if (status) where.status = status;
    if (tenantId) where.tenantId = parseInt(tenantId);
    if (unitId) where.unitId = parseInt(unitId);
    if (frequency) where.paymentFrequency = frequency;
    if (propertyId) where.unit = { propertyId: parseInt(propertyId) };
    if (search) {
      where.OR = [
        { referenceNo: { contains: search } },
        { tenant: { firstName: { contains: search } } },
        { tenant: { lastName: { contains: search } } },
      ];
    }

    const [leases, total] = await Promise.all([
      prisma.lease.findMany({
        where,
        skip,
        take,
        include: {
          ...LEASE_INCLUDE,
          _count: { select: { payments: true, invoices: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.lease.count({ where }),
    ]);

    // Attach days-remaining to each lease
    const enriched = leases.map((l) => ({
      ...l,
      daysRemaining: daysUntil(l.endDate),
      expiringSoon: isExpiringSoon(l.endDate),
    }));

    return successResponse(res, enriched, 200, buildMeta(total));
  } catch (err) {
    console.error('[getLeases]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// GET /api/leases/expiring  — must be before /:id
const getExpiringLeases = async (req, res) => {
  try {
    const days = parseInt(req.query.days) || 30;
    const now = new Date();
    const future = new Date();
    future.setDate(future.getDate() + days);

    const leases = await prisma.lease.findMany({
      where: {
        status: 'active',
        endDate: { gte: now, lte: future },
      },
      include: LEASE_INCLUDE,
      orderBy: { endDate: 'asc' },
    });

    const enriched = leases.map((l) => ({
      ...l,
      daysRemaining: daysUntil(l.endDate),
    }));

    return successResponse(res, enriched);
  } catch (err) {
    console.error('[getExpiringLeases]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// GET /api/leases/:id
const getLease = async (req, res) => {
  try {
    const lease = await prisma.lease.findUnique({
      where: { id: parseInt(req.params.id) },
      include: {
        ...LEASE_INCLUDE,
        payments: { orderBy: { dateIssued: 'desc' } },
        invoices: { orderBy: { dueDate: 'desc' } },
        documents: true,
      },
    });

    if (!lease) return errorResponse(res, 'Lease not found', 404);
    return successResponse(res, {
      ...lease,
      daysRemaining: daysUntil(lease.endDate),
      expiringSoon: isExpiringSoon(lease.endDate),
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
      return errorResponse(
        res,
        'tenantId, unitId, startDate, endDate, rentAmount and paymentFrequency are required',
        400
      );
    }

    const [tenant, unit] = await Promise.all([
      prisma.tenant.findUnique({ where: { id: parseInt(tenantId) } }),
      prisma.unit.findUnique({
        where: { id: parseInt(unitId) },
        include: { leases: { where: { status: 'active' } } },
      }),
    ]);

    if (!tenant) return errorResponse(res, 'Tenant not found', 404);
    if (!unit) return errorResponse(res, 'Unit not found', 404);
    if (unit.leases.length > 0) {
      return errorResponse(res, 'This unit already has an active lease', 409);
    }
    if (new Date(startDate) >= new Date(endDate)) {
      return errorResponse(res, 'endDate must be after startDate', 400);
    }

    // Generate a unique ref
    let referenceNo = generateLeaseRef();
    while (await prisma.lease.findUnique({ where: { referenceNo } })) {
      referenceNo = generateLeaseRef();
    }

    const lease = await prisma.lease.create({
      data: {
        referenceNo,
        tenantId: parseInt(tenantId),
        unitId: parseInt(unitId),
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        rentAmount: parseFloat(rentAmount),
        paymentFrequency,
        notes: notes || null,
      },
      include: LEASE_INCLUDE,
    });

    // Mark unit as occupied
    await prisma.unit.update({
      where: { id: parseInt(unitId) },
      data: { status: 'occupied' },
    });

    return successResponse(res, lease, 201);
  } catch (err) {
    console.error('[createLease]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// PUT /api/leases/:id
const updateLease = async (req, res) => {
  try {
    const { startDate, endDate, rentAmount, paymentFrequency, status, notes } = req.body;

    const existing = await prisma.lease.findUnique({ where: { id: parseInt(req.params.id) } });
    if (!existing) return errorResponse(res, 'Lease not found', 404);

    const lease = await prisma.lease.update({
      where: { id: parseInt(req.params.id) },
      data: {
        ...(startDate && { startDate: new Date(startDate) }),
        ...(endDate && { endDate: new Date(endDate) }),
        ...(rentAmount !== undefined && { rentAmount: parseFloat(rentAmount) }),
        ...(paymentFrequency && { paymentFrequency }),
        ...(status && { status }),
        ...(notes !== undefined && { notes }),
      },
      include: LEASE_INCLUDE,
    });

    // Free the unit if lease is terminated or expired
    if (status === 'terminated' || status === 'expired') {
      await prisma.unit.update({
        where: { id: existing.unitId },
        data: { status: 'vacant' },
      });
    }

    return successResponse(res, lease);
  } catch (err) {
    if (err.code === 'P2025') return errorResponse(res, 'Lease not found', 404);
    console.error('[updateLease]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// DELETE /api/leases/:id  (only non-active leases)
const deleteLease = async (req, res) => {
  try {
    const lease = await prisma.lease.findUnique({ where: { id: parseInt(req.params.id) } });
    if (!lease) return errorResponse(res, 'Lease not found', 404);
    if (lease.status === 'active') {
      return errorResponse(res, 'Cannot delete an active lease. Terminate it first.', 400);
    }

    await prisma.lease.delete({ where: { id: parseInt(req.params.id) } });
    return successResponse(res, { message: 'Lease deleted' });
  } catch (err) {
    if (err.code === 'P2025') return errorResponse(res, 'Lease not found', 404);
    console.error('[deleteLease]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

module.exports = {
  getLeases,
  getExpiringLeases,
  getLease,
  createLease,
  updateLease,
  deleteLease,
};