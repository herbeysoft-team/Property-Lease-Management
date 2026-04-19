const prisma = require('../config/prisma');
const { successResponse, errorResponse, paginate } = require('../utils/helper');
const { handleUpload, uploadImage, getFileUrl, deleteFile } = require('../utils/upload');

// GET /api/properties
const getProperties = async (req, res) => {
  try {
    const { search, type, status, city, state } = req.query;
    const { skip, take, buildMeta } = paginate(req.query);

    const where = {};
    if (type) where.type = type;
    if (status) where.status = status;
    if (city) where.city = { contains: city };
    if (state) where.state = { contains: state };
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { address: { contains: search } },
        { city: { contains: search } },
      ];
    }

    const [properties, total] = await Promise.all([
      prisma.property.findMany({
        where,
        skip,
        take,
        include: {
          units: { select: { id: true, identifier: true, status: true } },
          _count: { select: { units: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.property.count({ where }),
    ]);

    // Attach occupancy summary to each property
    const enriched = properties.map((p) => ({
      ...p,
      occupiedUnits: p.units.filter((u) => u.status === 'occupied').length,
      vacantUnits: p.units.filter((u) => u.status === 'vacant').length,
    }));

    return successResponse(res, enriched, 200, buildMeta(total));
  } catch (err) {
    console.error('[getProperties]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// GET /api/properties/:id
const getProperty = async (req, res) => {
  try {
    const property = await prisma.property.findUnique({
      where: { id: parseInt(req.params.id) },
      include: {
        units: {
          include: {
            leases: {
              where: { status: 'active' },
              include: {
                tenant: {
                  select: { id: true, firstName: true, lastName: true, phone: true, email: true },
                },
              },
            },
          },
        },
      },
    });

    if (!property) return errorResponse(res, 'Property not found', 404);

    const occupied = property.units.filter((u) => u.status === 'occupied').length;
    const vacant = property.units.filter((u) => u.status === 'vacant').length;
    const occupancyRate =
      property.units.length > 0
        ? ((occupied / property.units.length) * 100).toFixed(1)
        : '0.0';

    return successResponse(res, { ...property, occupied, vacant, occupancyRate });
  } catch (err) {
    console.error('[getProperty]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// POST /api/properties
const createProperty = async (req, res) => {
  try {
    const { name, address, city, state, type, category, totalUnits, description } = req.body;

    if (!name || !address || !city || !state || !type) {
      return errorResponse(res, 'name, address, city, state and type are required', 400);
    }

    const property = await prisma.property.create({
      data: {
        name,
        address,
        city,
        state,
        type,
        category: category || null,
        totalUnits: parseInt(totalUnits) || 1,
        description: description || null,
        imageUrl: req.body.imageUrl || null,
      },
    });

    return successResponse(res, property, 201);
  } catch (err) {
    console.error('[createProperty]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// POST /api/properties/:id/image  (upload property cover image)
const uploadPropertyImage = async (req, res) => {
  try {
    await handleUpload(uploadImage)(req, res);

    if (!req.file) return errorResponse(res, 'No image file provided', 400);

    const imageUrl = getFileUrl(req.file);
    const property = await prisma.property.findUnique({
      where: { id: parseInt(req.params.id) },
    });
    if (!property) return errorResponse(res, 'Property not found', 404);

    // Delete old image if exists
    if (property.imageUrl) deleteFile(property.imageUrl);

    const updated = await prisma.property.update({
      where: { id: parseInt(req.params.id) },
      data: { imageUrl },
    });

    return successResponse(res, updated);
  } catch (err) {
    console.error('[uploadPropertyImage]', err);
    return errorResponse(res, err.message || 'Server error', err.status || 500);
  }
};

// PUT /api/properties/:id
const updateProperty = async (req, res) => {
  try {
    const { name, address, city, state, type, category, totalUnits, description, status, imageUrl } =
      req.body;

    const property = await prisma.property.update({
      where: { id: parseInt(req.params.id) },
      data: {
        ...(name && { name }),
        ...(address && { address }),
        ...(city && { city }),
        ...(state && { state }),
        ...(type && { type }),
        ...(category !== undefined && { category }),
        ...(totalUnits !== undefined && { totalUnits: parseInt(totalUnits) }),
        ...(description !== undefined && { description }),
        ...(status && { status }),
        ...(imageUrl !== undefined && { imageUrl }),
      },
    });

    return successResponse(res, property);
  } catch (err) {
    if (err.code === 'P2025') return errorResponse(res, 'Property not found', 404);
    console.error('[updateProperty]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// DELETE /api/properties/:id
const deleteProperty = async (req, res) => {
  try {
    const property = await prisma.property.findUnique({
      where: { id: parseInt(req.params.id) },
      include: { units: { include: { leases: { where: { status: 'active' } } } } },
    });

    if (!property) return errorResponse(res, 'Property not found', 404);

    const hasActiveLeases = property.units.some((u) => u.leases.length > 0);
    if (hasActiveLeases) {
      return errorResponse(res, 'Cannot delete property with active leases', 400);
    }

    if (property.imageUrl) deleteFile(property.imageUrl);

    await prisma.property.delete({ where: { id: parseInt(req.params.id) } });
    return successResponse(res, { message: 'Property deleted successfully' });
  } catch (err) {
    if (err.code === 'P2025') return errorResponse(res, 'Property not found', 404);
    console.error('[deleteProperty]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// GET /api/properties/:id/stats
const getPropertyStats = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [property, payments] = await Promise.all([
      prisma.property.findUnique({
        where: { id },
        include: { units: { select: { id: true, status: true } } },
      }),
      prisma.payment.findMany({
        where: { lease: { unit: { propertyId: id } }, status: 'cleared' },
        select: { amount: true },
      }),
    ]);

    if (!property) return errorResponse(res, 'Property not found', 404);

    const occupied = property.units.filter((u) => u.status === 'occupied').length;
    const vacant = property.units.filter((u) => u.status === 'vacant').length;
    const totalRevenue = payments.reduce((sum, p) => sum + parseFloat(p.amount), 0);

    return successResponse(res, {
      totalUnits: property.units.length,
      occupied,
      vacant,
      occupancyRate:
        property.units.length > 0
          ? ((occupied / property.units.length) * 100).toFixed(1)
          : '0.0',
      totalRevenue,
    });
  } catch (err) {
    console.error('[getPropertyStats]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

module.exports = {
  getProperties,
  getProperty,
  createProperty,
  uploadPropertyImage,
  updateProperty,
  deleteProperty,
  getPropertyStats,
};