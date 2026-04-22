const db = require('../utils/db');
const { successResponse, errorResponse, paginate } = require('../utils/helper');
const { handleUpload, uploadImage, getFileUrl, deleteFile } = require('../utils/upload');

// GET /api/properties
const getProperties = async (req, res) => {
  try {
    const { search, type, status, city, state } = req.query;
    const { skip, take, buildMeta } = paginate(req.query);

    let where = 'WHERE 1=1';
    const params = [];

    if (type)   { where += ' AND p.type = ?'; params.push(type); }
    if (status) { where += ' AND p.status = ?'; params.push(status); }
    if (city)   { where += ' AND p.city LIKE ?'; params.push(`%${city}%`); }
    if (state)  { where += ' AND p.state LIKE ?'; params.push(`%${state}%`); }
    if (search) {
      where += ' AND (p.name LIKE ? OR p.address LIKE ? OR p.city LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total FROM property p ${where}`,
      params
    );

    const [properties] = await db.query(
      `SELECT p.*, 
        (SELECT COUNT(*) FROM unit u WHERE u.propertyId = p.id) AS totalUnits,
        (SELECT COUNT(*) FROM unit u WHERE u.propertyId = p.id AND u.status = 'occupied') AS occupied_units,
        (SELECT COUNT(*) FROM unit u WHERE u.propertyId = p.id AND u.status = 'vacant') AS vacant_units
       FROM property p ${where}
       ORDER BY p.createdAt DESC
       LIMIT ? OFFSET ?`,
      [...params, take, skip]
    );

    return res.json({
      success: true,
      data: properties,
      meta: buildMeta(total)
    });

  } catch (err) {
    console.error('[getProperties]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// GET /api/properties/:id
const getProperty = async (req, res) => {
  try {
    const id = parseInt(req.params.id);

    const [[prop]] = await db.query(
      'SELECT * FROM property WHERE id = ?',
      [id]
    );
    if (!prop) return errorResponse(res, 'Property not found', 404);

    const [units] = await db.query(
      `SELECT u.*,
        t.id as tenantId, t.firstName, t.lastName, t.phone, t.email,
        l.id AS leaseId, l.referenceNo, l.status AS lease_status
       FROM unit u
       LEFT JOIN lease l ON l.unitId = u.id AND l.status = 'active'
       LEFT JOIN tenant t ON t.id = l.tenantId
       WHERE u.propertyId = ?`,
      [id]
    );

    const occupied = units.filter(u => u.status === 'occupied').length;
    const vacant = units.filter(u => u.status === 'vacant').length;
    const occupancyRate =
      units.length > 0 ? ((occupied / units.length) * 100).toFixed(1) : '0.0';

    prop.units = units.map(u => ({
      id: u.id,
      identifier: u.identifier,
      floor: u.floor,
      size: u.size,
      bedrooms: u.bedrooms,
      bathrooms: u.bathrooms,
      status: u.status,
      leases: u.leaseId ? [{
        id: u.leaseId,
        referenceNo: u.referenceNo,
        status: u.lease_status,
        tenant: {
          id: u.tenantId,
          firstName: u.firstName,
          lastName: u.lastName,
          phone: u.phone,
          email: u.email
        }
      }] : []
    }));

    prop.occupied = occupied;
    prop.vacant = vacant;
    prop.occupancyRate = occupancyRate;

    return successResponse(res, prop);

  } catch (err) {
    console.error('[getProperty]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// POST /api/properties
const createProperty = async (req, res) => {
  try {
    const { name, address, city, state, type, category, totalUnits, description, imageUrl } = req.body;

    if (!name || !address || !city || !state || !type) {
      return errorResponse(res, 'name, address, city, state and type are required', 400);
    }

    const [result] = await db.query(
      `INSERT INTO property (name, address, city, state, type, category, totalUnits, description, imageUrl)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name,
        address,
        city,
        state,
        type,
        category || null,
        parseInt(totalUnits) || 1,
        description || null,
        imageUrl || null
      ]
    );

    const [[property]] = await db.query(
      'SELECT * FROM property WHERE id = ?',
      [result.insertId]
    );

    return successResponse(res, property, 201);

  } catch (err) {
    console.error('[createProperty]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// POST /api/properties/:id/image
const uploadPropertyImage = async (req, res) => {
  try {
    await handleUpload(uploadImage)(req, res);

    if (!req.file) {
      return errorResponse(res, 'No image file provided', 400);
    }

    const id = parseInt(req.params.id);

    const [[prop]] = await db.query(
      'SELECT * FROM property WHERE id = ?',
      [id]
    );
    if (!prop) return errorResponse(res, 'Property not found', 404);

    if (prop.imageUrl) deleteFile(prop.imageUrl);

    const imageUrl = getFileUrl(req.file);

    await db.query(
      'UPDATE property SET imageUrl = ? WHERE id = ?',
      [imageUrl, id]
    );

    const [[updated]] = await db.query(
      'SELECT * FROM property WHERE id = ?',
      [id]
    );

    return successResponse(res, updated);

  } catch (err) {
    console.error('[uploadPropertyImage]', err);
    return errorResponse(res, err.message || 'Server error', err.status || 500);
  }
};

// PUT /api/properties/:id
const updateProperty = async (req, res) => {
  try {
    const id = parseInt(req.params.id);

    const [[prop]] = await db.query(
      'SELECT id FROM property WHERE id = ?',
      [id]
    );
    if (!prop) return errorResponse(res, 'Property not found', 404);

    const { name, address, city, state, type, category, totalUnits, description, status, imageUrl } = req.body;

    const fields = [];
    const params = [];

    if (name !== undefined)        { fields.push('name = ?'); params.push(name); }
    if (address !== undefined)     { fields.push('address = ?'); params.push(address); }
    if (city !== undefined)        { fields.push('city = ?'); params.push(city); }
    if (state !== undefined)       { fields.push('state = ?'); params.push(state); }
    if (type !== undefined)        { fields.push('type = ?'); params.push(type); }
    if (category !== undefined)    { fields.push('category = ?'); params.push(category); }
    if (totalUnits !== undefined)  { fields.push('totalUnits = ?'); params.push(parseInt(totalUnits)); }
    if (description !== undefined) { fields.push('description = ?'); params.push(description); }
    if (status !== undefined)      { fields.push('status = ?'); params.push(status); }
    if (imageUrl !== undefined)    { fields.push('imageUrl = ?'); params.push(imageUrl); }

    if (fields.length === 0) {
      return errorResponse(res, 'No fields to update', 400);
    }

    await db.query(
      `UPDATE property SET ${fields.join(', ')} WHERE id = ?`,
      [...params, id]
    );

    const [[updated]] = await db.query(
      'SELECT * FROM property WHERE id = ?',
      [id]
    );

    return successResponse(res, updated);

  } catch (err) {
    console.error('[updateProperty]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// DELETE /api/properties/:id
const deleteProperty = async (req, res) => {
  try {
    const id = parseInt(req.params.id);

    const [[prop]] = await db.query(
      'SELECT * FROM property WHERE id = ?',
      [id]
    );
    if (!prop) return errorResponse(res, 'Property not found', 404);

    const [[{ activeLeases }]] = await db.query(
      `SELECT COUNT(*) AS activeLeases
       FROM lease l
       JOIN unit u ON u.id = l.unitId
       WHERE u.propertyId = ? AND l.status = 'active'`,
      [id]
    );

    if (activeLeases > 0) {
      return errorResponse(res, 'Cannot delete property with active leases', 400);
    }

    if (prop.imageUrl) deleteFile(prop.imageUrl);

    await db.query(
      'DELETE FROM property WHERE id = ?',
      [id]
    );

    return successResponse(res, {
      message: 'Property deleted successfully'
    });

  } catch (err) {
    console.error('[deleteProperty]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// GET /api/properties/:id/stats
const getPropertyStats = async (req, res) => {
  try {
    const id = parseInt(req.params.id);

    const [[prop]] = await db.query(
      'SELECT id FROM property WHERE id = ?',
      [id]
    );
    if (!prop) return errorResponse(res, 'Property not found', 404);

    const [[stats]] = await db.query(
      `SELECT
         COUNT(*) AS totalUnits,
         SUM(CASE WHEN status='occupied' THEN 1 ELSE 0 END) AS occupied,
         SUM(CASE WHEN status='vacant'   THEN 1 ELSE 0 END) AS vacant
       FROM unit WHERE propertyId = ?`,
      [id]
    );

    const [[rev]] = await db.query(
      `SELECT COALESCE(SUM(p.amount), 0) AS total_revenue
       FROM payment p
       JOIN lease l ON l.id = p.leaseId
       JOIN unit u ON u.id = l.unitId
       WHERE u.propertyId = ? AND p.status = 'cleared'`,
      [id]
    );

    const occupied = parseInt(stats.occupied || 0);
    const totalUnits = parseInt(stats.totalUnits || 0);

    const data = {
      totalUnits,
      occupied,
      vacant: parseInt(stats.vacant || 0),
      occupancyRate:
        totalUnits > 0
          ? ((occupied / totalUnits) * 100).toFixed(1)
          : '0.0',
      totalRevenue: parseFloat(rev.total_revenue),
    };

    return successResponse(res, data);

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
  getPropertyStats
};