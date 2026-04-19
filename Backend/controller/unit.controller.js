const prisma = require('../config/prisma');
const { successResponse, errorResponse, paginate } = require('../utils/helper');

// GET /api/units?propertyId=&status=
const getUnits = async (req, res) => {
  try {
    const { propertyId, status, search } = req.query;
    const { skip, take, buildMeta } = paginate(req.query);

    const where = {};
    if (propertyId) where.propertyId = parseInt(propertyId);
    if (status) where.status = status;
    if (search) where.identifier = { contains: search };

    const [units, total] = await Promise.all([
      prisma.unit.findMany({
        where,
        skip,
        take,
        include: {
          property: { select: { id: true, name: true, city: true, type: true } },
          leases: {
            where: { status: 'active' },
            include: {
              tenant: { select: { id: true, firstName: true, lastName: true, phone: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.unit.count({ where }),
    ]);

    return successResponse(res, units, 200, buildMeta(total));
  } catch (err) {
    console.error('[getUnits]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// GET /api/units/:id
const getUnit = async (req, res) => {
  try {
    const unit = await prisma.unit.findUnique({
      where: { id: parseInt(req.params.id) },
      include: {
        property: true,
        leases: {
          include: {
            tenant: true,
            payments: { orderBy: { dateIssued: 'desc' }, take: 10 },
            invoices: { orderBy: { dueDate: 'desc' }, take: 5 },
          },
          orderBy: { createdAt: 'desc' },
        },
        documents: true,
      },
    });

    if (!unit) return errorResponse(res, 'Unit not found', 404);
    return successResponse(res, unit);
  } catch (err) {
    console.error('[getUnit]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// POST /api/units
const createUnit = async (req, res) => {
  try {
    const { propertyId, identifier, floor, size, bedrooms, bathrooms, description } = req.body;

    if (!propertyId || !identifier) {
      return errorResponse(res, 'propertyId and identifier are required', 400);
    }

    // Check property exists
    const property = await prisma.property.findUnique({ where: { id: parseInt(propertyId) } });
    if (!property) return errorResponse(res, 'Property not found', 404);

    const unit = await prisma.unit.create({
      data: {
        propertyId: parseInt(propertyId),
        identifier,
        floor: floor || null,
        size: size ? parseFloat(size) : null,
        bedrooms: bedrooms ? parseInt(bedrooms) : null,
        bathrooms: bathrooms ? parseInt(bathrooms) : null,
        description: description || null,
      },
      include: { property: { select: { id: true, name: true } } },
    });

    return successResponse(res, unit, 201);
  } catch (err) {
    console.error('[createUnit]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// PUT /api/units/:id
const updateUnit = async (req, res) => {
  try {
    const { identifier, floor, size, bedrooms, bathrooms, description, status } = req.body;

    const unit = await prisma.unit.update({
      where: { id: parseInt(req.params.id) },
      data: {
        ...(identifier && { identifier }),
        ...(floor !== undefined && { floor }),
        ...(size !== undefined && { size: size ? parseFloat(size) : null }),
        ...(bedrooms !== undefined && { bedrooms: bedrooms ? parseInt(bedrooms) : null }),
        ...(bathrooms !== undefined && { bathrooms: bathrooms ? parseInt(bathrooms) : null }),
        ...(description !== undefined && { description }),
        ...(status && { status }),
      },
    });

    return successResponse(res, unit);
  } catch (err) {
    if (err.code === 'P2025') return errorResponse(res, 'Unit not found', 404);
    console.error('[updateUnit]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// DELETE /api/units/:id
const deleteUnit = async (req, res) => {
  try {
    const unit = await prisma.unit.findUnique({
      where: { id: parseInt(req.params.id) },
      include: { leases: { where: { status: 'active' } } },
    });

    if (!unit) return errorResponse(res, 'Unit not found', 404);
    if (unit.leases.length > 0) {
      return errorResponse(res, 'Cannot delete a unit with an active lease', 400);
    }

    await prisma.unit.delete({ where: { id: parseInt(req.params.id) } });
    return successResponse(res, { message: 'Unit deleted successfully' });
  } catch (err) {
    if (err.code === 'P2025') return errorResponse(res, 'Unit not found', 404);
    console.error('[deleteUnit]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

module.exports = { getUnits, getUnit, createUnit, updateUnit, deleteUnit };