const prisma = require('../config/prisma');
const { successResponse, errorResponse, paginate } = require('../utils/helper');
const { generateMaintenanceRef } = require('../utils/generator');

// GET /api/maintenance
const getMaintenanceRequests = async (req, res) => {
  try {
    const { status, priority, search } = req.query;
    const { skip, take, buildMeta } = paginate(req.query);

    const where = {};
    if (status) where.status = status;
    if (priority) where.priority = priority;
    if (search) {
      where.OR = [
        { title: { contains: search } },
        { site: { contains: search } },
        { refId: { contains: search } },
      ];
    }

    const [requests, total] = await Promise.all([
      prisma.maintenanceRequest.findMany({
        where,
        skip,
        take,
        orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
      }),
      prisma.maintenanceRequest.count({ where }),
    ]);

    return successResponse(res, requests, 200, buildMeta(total));
  } catch (err) {
    console.error('[getMaintenanceRequests]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// GET /api/maintenance/:id
const getMaintenanceRequest = async (req, res) => {
  try {
    const request = await prisma.maintenanceRequest.findUnique({
      where: { id: parseInt(req.params.id) },
    });
    if (!request) return errorResponse(res, 'Maintenance request not found', 404);
    return successResponse(res, request);
  } catch (err) {
    console.error('[getMaintenanceRequest]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// POST /api/maintenance
const createMaintenanceRequest = async (req, res) => {
  try {
    const { title, description, site, priority, cost } = req.body;

    if (!title || !description || !site) {
      return errorResponse(res, 'title, description and site are required', 400);
    }

    const validPriorities = ['low', 'normal', 'high', 'urgent'];
    if (priority && !validPriorities.includes(priority)) {
      return errorResponse(res, `priority must be one of: ${validPriorities.join(', ')}`, 400);
    }

    const refId = generateMaintenanceRef();

    const request = await prisma.maintenanceRequest.create({
      data: {
        title,
        description,
        site,
        priority: priority || 'normal',
        cost: cost ? parseFloat(cost) : null,
        refId,
      },
    });

    return successResponse(res, request, 201);
  } catch (err) {
    console.error('[createMaintenanceRequest]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// PUT /api/maintenance/:id
const updateMaintenanceRequest = async (req, res) => {
  try {
    const { title, description, site, priority, status, cost } = req.body;

    const validPriorities = ['low', 'normal', 'high', 'urgent'];
    const validStatuses = ['pending', 'in_progress', 'resolved'];

    if (priority && !validPriorities.includes(priority)) {
      return errorResponse(res, `Invalid priority`, 400);
    }
    if (status && !validStatuses.includes(status)) {
      return errorResponse(res, `Invalid status`, 400);
    }

    const request = await prisma.maintenanceRequest.update({
      where: { id: parseInt(req.params.id) },
      data: {
        ...(title && { title }),
        ...(description && { description }),
        ...(site && { site }),
        ...(priority && { priority }),
        ...(status && { status }),
        ...(cost !== undefined && { cost: cost ? parseFloat(cost) : null }),
      },
    });

    return successResponse(res, request);
  } catch (err) {
    if (err.code === 'P2025') return errorResponse(res, 'Maintenance request not found', 404);
    console.error('[updateMaintenanceRequest]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// DELETE /api/maintenance/:id
const deleteMaintenanceRequest = async (req, res) => {
  try {
    await prisma.maintenanceRequest.delete({ where: { id: parseInt(req.params.id) } });
    return successResponse(res, { message: 'Maintenance request deleted' });
  } catch (err) {
    if (err.code === 'P2025') return errorResponse(res, 'Maintenance request not found', 404);
    console.error('[deleteMaintenanceRequest]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

module.exports = {
  getMaintenanceRequests,
  getMaintenanceRequest,
  createMaintenanceRequest,
  updateMaintenanceRequest,
  deleteMaintenanceRequest,
};