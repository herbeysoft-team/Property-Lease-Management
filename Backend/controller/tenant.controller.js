const prisma = require('../config/prisma');
const { successResponse, errorResponse, paginate } = require('../utils/helper');

// GET /api/tenants
const getTenants = async (req, res) => {
  try {
    const { search, tier } = req.query;
    const { skip, take, buildMeta } = paginate(req.query);

    const where = {};
    if (tier) where.tier = tier;
    if (search) {
      where.OR = [
        { firstName: { contains: search } },
        { lastName: { contains: search } },
        { email: { contains: search } },
        { phone: { contains: search } },
        { company: { contains: search } },
      ];
    }

    const [tenants, total] = await Promise.all([
      prisma.tenant.findMany({
        where,
        skip,
        take,
        include: {
          leases: {
            where: { status: 'active' },
            select: {
              id: true,
              referenceNo: true,
              status: true,
              endDate: true,
              rentAmount: true,
              unit: {
                select: {
                  identifier: true,
                  property: { select: { name: true, city: true } },
                },
              },
            },
          },
          _count: { select: { leases: true, documents: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.tenant.count({ where }),
    ]);

    return successResponse(res, tenants, 200, buildMeta(total));
  } catch (err) {
    console.error('[getTenants]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// GET /api/tenants/:id
const getTenant = async (req, res) => {
  try {
    const tenant = await prisma.tenant.findUnique({
      where: { id: parseInt(req.params.id) },
      include: {
        leases: {
          include: {
            unit: { include: { property: true } },
            payments: { orderBy: { dateIssued: 'desc' }, take: 10 },
            invoices: { orderBy: { dueDate: 'desc' }, take: 5 },
          },
          orderBy: { createdAt: 'desc' },
        },
        documents: true,
      },
    });

    if (!tenant) return errorResponse(res, 'Tenant not found', 404);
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

    if (!firstName || !lastName || !phone) {
      return errorResponse(res, 'firstName, lastName and phone are required', 400);
    }

    const tenant = await prisma.tenant.create({
      data: {
        firstName,
        lastName,
        email: email ? email.toLowerCase() : null,
        phone,
        nin: nin || null,
        occupation: occupation || null,
        company: company || null,
        address: address || null,
        tier: tier || 'standard',
      },
    });

    return successResponse(res, tenant, 201);
  } catch (err) {
    console.error('[createTenant]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// PUT /api/tenants/:id
const updateTenant = async (req, res) => {
  try {
    const { firstName, lastName, email, phone, nin, occupation, company, address, tier } = req.body;

    const tenant = await prisma.tenant.update({
      where: { id: parseInt(req.params.id) },
      data: {
        ...(firstName && { firstName }),
        ...(lastName && { lastName }),
        ...(email !== undefined && { email: email ? email.toLowerCase() : null }),
        ...(phone && { phone }),
        ...(nin !== undefined && { nin }),
        ...(occupation !== undefined && { occupation }),
        ...(company !== undefined && { company }),
        ...(address !== undefined && { address }),
        ...(tier && { tier }),
      },
    });

    return successResponse(res, tenant);
  } catch (err) {
    if (err.code === 'P2025') return errorResponse(res, 'Tenant not found', 404);
    console.error('[updateTenant]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// DELETE /api/tenants/:id
const deleteTenant = async (req, res) => {
  try {
    const tenant = await prisma.tenant.findUnique({
      where: { id: parseInt(req.params.id) },
      include: { leases: { where: { status: 'active' } } },
    });

    if (!tenant) return errorResponse(res, 'Tenant not found', 404);
    if (tenant.leases.length > 0) {
      return errorResponse(res, 'Cannot delete a tenant with an active lease', 400);
    }

    await prisma.tenant.delete({ where: { id: parseInt(req.params.id) } });
    return successResponse(res, { message: 'Tenant deleted successfully' });
  } catch (err) {
    if (err.code === 'P2025') return errorResponse(res, 'Tenant not found', 404);
    console.error('[deleteTenant]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// GET /api/tenants/:id/payment-history
const getTenantPaymentHistory = async (req, res) => {
  try {
    const { skip, take, buildMeta } = paginate(req.query);

    const [payments, total] = await Promise.all([
      prisma.payment.findMany({
        where: { lease: { tenantId: parseInt(req.params.id) } },
        include: {
          lease: {
            select: {
              referenceNo: true,
              unit: { select: { identifier: true, property: { select: { name: true } } } },
            },
          },
        },
        orderBy: { dateIssued: 'desc' },
        skip,
        take,
      }),
      prisma.payment.count({ where: { lease: { tenantId: parseInt(req.params.id) } } }),
    ]);

    return successResponse(res, payments, 200, buildMeta(total));
  } catch (err) {
    console.error('[getTenantPaymentHistory]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

module.exports = {
  getTenants,
  getTenant,
  createTenant,
  updateTenant,
  deleteTenant,
  getTenantPaymentHistory,
};