const db = require('../utils/db');
const { successResponse, errorResponse, paginate } = require('../utils/helper');

// GET /api/units
const getUnits = async (req, res) => {
  try {
    const { propertyId, status, search } = req.query;
    const { skip, take, buildMeta } = paginate(req.query);

    let where = 'WHERE 1=1';
    const params = [];

    if (propertyId) {
      where += ' AND u.propertyId = ?';
      params.push(parseInt(propertyId));
    }

    if (status) {
      where += ' AND u.status = ?';
      params.push(status);
    }

    if (search) {
      where += ' AND u.identifier LIKE ?';
      params.push(`%${search}%`);
    }

    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total FROM unit u ${where}`,
      params
    );

    const [units] = await db.query(
      `SELECT u.*,
         p.id AS prop_id, p.name AS prop_name, p.city AS prop_city, p.type AS prop_type,
         t.id AS tenantId, t.firstName, t.lastName, t.phone,
         l.id AS lease_id, l.referenceNo, l.status AS lease_status
       FROM unit u
       JOIN property p ON p.id = u.propertyId
       LEFT JOIN lease l ON l.unitId = u.id AND l.status = 'active'
       LEFT JOIN tenant t ON t.id = l.tenantId
       ${where}
       ORDER BY u.createdAt DESC
       LIMIT ? OFFSET ?`,
      [...params, take, skip]
    );

    const shaped = units.map(u => ({
      id: u.id,
      identifier: u.identifier,
      floor: u.floor,
      size: u.size,
      bedrooms: u.bedrooms,
      bathrooms: u.bathrooms,
      status: u.status,
      description: u.description,
      createdAt: u.createdAt,
      updatedAt: u.updatedAt,
      property: {
        id: u.prop_id,
        name: u.prop_name,
        city: u.prop_city,
        type: u.prop_type
      },
      leases: u.lease_id
        ? [{
            id: u.lease_id,
            referenceNo: u.referenceNo,
            status: u.lease_status,
            tenant: {
              id: u.tenantId,
              firstName: u.firstName,
              lastName: u.lastName,
              phone: u.phone
            }
          }]
        : []
    }));

    return successResponse(res, shaped, 200, buildMeta(total));

  } catch (err) {
    console.error('[getUnits]', err);
    return errorResponse(res, 'Server error', 500);
  }
};


// GET /api/units/:id
const getUnit = async (req, res) => {
  try {
    const id = parseInt(req.params.id);

    const [[unit]] = await db.query(
      `SELECT u.*, p.id AS prop_id, p.name AS prop_name, p.city, p.state, p.type
       FROM unit u
       JOIN property p ON p.id = u.propertyId
       WHERE u.id = ?`,
      [id]
    );

    if (!unit) return errorResponse(res, 'Unit not found', 404);

    const [leases] = await db.query(
      `SELECT l.*, t.firstName, t.lastName, t.phone, t.email
       FROM lease l
       JOIN tenant t ON t.id = l.tenantId
       WHERE l.unitId = ?
       ORDER BY l.createdAt DESC`,
      [id]
    );

    const [documents] = await db.query(
      'SELECT * FROM document WHERE unitId = ?',
      [id]
    );

    unit.property = {
      id: unit.prop_id,
      name: unit.prop_name,
      city: unit.city,
      state: unit.state,
      type: unit.type
    };

    unit.leases = leases.map(l => ({
      ...l,
      tenant: {
        firstName: l.firstName,
        lastName: l.lastName,
        phone: l.phone,
        email: l.email
      }
    }));

    unit.documents = documents;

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

    const [[prop]] = await db.query(
      'SELECT id FROM property WHERE id = ?',
      [parseInt(propertyId)]
    );

    if (!prop) return errorResponse(res, 'Property not found', 404);

    const [result] = await db.query(
      `INSERT INTO unit (propertyId, identifier, floor, size, bedrooms, bathrooms, description)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        parseInt(propertyId),
        identifier,
        floor || null,
        size ? parseFloat(size) : null,
        bedrooms ? parseInt(bedrooms) : null,
        bathrooms ? parseInt(bathrooms) : null,
        description || null
      ]
    );

    const [[unit]] = await db.query(
      `SELECT u.*, p.id AS prop_id, p.name AS prop_name
       FROM unit u
       JOIN property p ON p.id = u.propertyId
       WHERE u.id = ?`,
      [result.insertId]
    );

    unit.property = {
      id: unit.prop_id,
      name: unit.prop_name
    };

    return successResponse(res, unit, 201);

  } catch (err) {
    console.error('[createUnit]', err);
    return errorResponse(res, 'Server error', 500);
  }
};


// PUT /api/units/:id
const updateUnit = async (req, res) => {
  try {
    const id = parseInt(req.params.id);

    const [[unit]] = await db.query(
      'SELECT * FROM unit WHERE id = ?',
      [id]
    );

    if (!unit) return errorResponse(res, 'Unit not found', 404);

    const { identifier, floor, size, bedrooms, bathrooms, description, status } = req.body;

    const fields = [];
    const params = [];

    if (identifier !== undefined) { fields.push('identifier = ?'); params.push(identifier); }
    if (floor !== undefined) { fields.push('floor = ?'); params.push(floor); }
    if (size !== undefined) { fields.push('size = ?'); params.push(size ? parseFloat(size) : null); }
    if (bedrooms !== undefined) { fields.push('bedrooms = ?'); params.push(bedrooms ? parseInt(bedrooms) : null); }
    if (bathrooms !== undefined) { fields.push('bathrooms = ?'); params.push(bathrooms ? parseInt(bathrooms) : null); }
    if (description !== undefined) { fields.push('description = ?'); params.push(description); }
    if (status !== undefined) { fields.push('status = ?'); params.push(status); }

    if (fields.length === 0) {
      return errorResponse(res, 'No fields to update', 400);
    }

    await db.query(
      `UPDATE unit SET ${fields.join(', ')} WHERE id = ?`,
      [...params, id]
    );

    const [[updated]] = await db.query(
      'SELECT * FROM unit WHERE id = ?',
      [id]
    );

    return successResponse(res, updated);

  } catch (err) {
    console.error('[updateUnit]', err);
    return errorResponse(res, 'Server error', 500);
  }
};


// DELETE /api/units/:id
const deleteUnit = async (req, res) => {
  try {
    const id = parseInt(req.params.id);

    const [[unit]] = await db.query(
      'SELECT * FROM unit WHERE id = ?',
      [id]
    );

    if (!unit) return errorResponse(res, 'Unit not found', 404);

    const [[{ active }]] = await db.query(
      `SELECT COUNT(*) AS active FROM lease WHERE unitId = ? AND status = 'active'`,
      [id]
    );

    if (active > 0) {
      return errorResponse(res, 'Cannot delete a unit with an active lease', 400);
    }

    await db.query('DELETE FROM unit WHERE id = ?', [id]);

    return successResponse(res, { message: 'Unit deleted successfully' });

  } catch (err) {
    console.error('[deleteUnit]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

module.exports = {
  getUnits,
  getUnit,
  createUnit,
  updateUnit,
  deleteUnit
};