/**
 * Standard success response
 */
const successResponse = (res, data, statusCode = 200, meta = {}) => {
  return res.status(statusCode).json({
    success: true,
    data,
    ...meta,
  });
};

/**
 * Standard error response
 */
const errorResponse = (res, message, statusCode = 400, errors = null) => {
  const body = { success: false, message };
  if (errors) body.errors = errors;
  return res.status(statusCode).json(body);
};

/**
 * Build pagination object and calculate skip for Prisma
 * @param {object} query - req.query
 * @returns {{ skip, take, pagination }}
 */
const paginate = (query) => {
  const page = Math.max(1, parseInt(query.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit) || 20));
  const skip = (page - 1) * limit;

  return {
    skip,
    take: limit,
    buildMeta: (total) => ({
      pagination: {
        total,
        page,
        limit,
        pages: Math.ceil(total / limit),
        hasNext: page < Math.ceil(total / limit),
        hasPrev: page > 1,
      },
    }),
  };
};

/**
 * Wraps a controller async function and forwards unhandled errors to next()
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

/**
 * Format a Decimal (Prisma) to a plain number string
 */
const formatDecimal = (value) => {
  if (value === null || value === undefined) return null;
  return parseFloat(value.toString());
};

module.exports = {
  successResponse,
  errorResponse,
  paginate,
  asyncHandler,
  formatDecimal,
};