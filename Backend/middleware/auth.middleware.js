const jwt = require('jsonwebtoken');
const prisma = require('../config/prisma');

/**
 * Extracts the raw JWT string from the Authorization header.
 * Accepts:  "Bearer <token>"
 * Returns:  token string or null
 */
const extractToken = (req) => {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    return header.split(' ')[1].trim();
  }
  return null;
};

// ─── authenticate ─────────────────────────────────────────────────────────────
/**
 * Protects a route — request MUST carry a valid JWT.
 *
 * On success:  attaches `req.user` (full DB row, password excluded) and calls next()
 * On failure:  responds with 401 JSON — never calls next()
 *
 * Error differentiation:
 *   • Missing token          → 401  "No authentication token provided"
 *   • Malformed / invalid    → 401  "Invalid token"
 *   • Expired                → 401  "Token has expired. Please log in again."
 *   • User deleted mid-session → 401 "Account not found"
 */
const authenticate = async (req, res, next) => {
  const token = extractToken(req);

  if (!token) {
    return res.status(401).json({
      success: false,
      code: 'NO_TOKEN',
      message: 'No authentication token provided',
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Load user fresh from DB every request (catches deleted / deactivated accounts)
    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
        updatedAt: true,
        // password intentionally excluded
      },
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        code: 'ACCOUNT_NOT_FOUND',
        message: 'Account not found. It may have been deleted.',
      });
    }

    req.user = user;
    next();
  } catch (err) {
    // jwt.verify throws named errors we can inspect
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        code: 'TOKEN_EXPIRED',
        message: 'Token has expired. Please log in again.',
      });
    }

    if (err.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        code: 'TOKEN_INVALID',
        message: 'Invalid token. Please log in again.',
      });
    }

    if (err.name === 'NotBeforeError') {
      return res.status(401).json({
        success: false,
        code: 'TOKEN_NOT_ACTIVE',
        message: 'Token is not yet active.',
      });
    }

    // Unexpected error (e.g. DB down) — log it but don't leak internals
    console.error('[authenticate] Unexpected error:', err);
    return res.status(500).json({
      success: false,
      code: 'AUTH_ERROR',
      message: 'Authentication failed due to a server error.',
    });
  }
};

// ─── optionalAuth ─────────────────────────────────────────────────────────────
/**
 * Soft authentication — attaches `req.user` if a valid token is present,
 * but always calls next() even if no token is provided or the token is invalid.
 *
 * Useful for routes that behave differently for authenticated vs anonymous users.
 */
const optionalAuth = async (req, res, next) => {
  const token = extractToken(req);
  if (!token) return next();

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: { id: true, email: true, name: true, role: true },
    });
    if (user) req.user = user;
  } catch {
    // silently ignore — this is optional
  }

  next();
};

// ─── requireRole ─────────────────────────────────────────────────────────────
/**
 * Role-based access guard — must be used AFTER authenticate.
 *
 * Usage:  router.delete('/:id', authenticate, requireRole('superadmin'), handler)
 *
 * @param {...string} roles — one or more allowed roles
 */
const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) {
    // Means requireRole was used without authenticate — developer mistake
    return res.status(500).json({
      success: false,
      code: 'MIDDLEWARE_ORDER_ERROR',
      message: 'requireRole must be used after authenticate middleware.',
    });
  }

  if (!roles.includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      code: 'FORBIDDEN',
      message: `Access denied. Required role: ${roles.join(' or ')}.`,
    });
  }

  next();
};

// ─── requireSelf ─────────────────────────────────────────────────────────────
/**
 * Ensures the authenticated user can only access their own resource,
 * unless they have an elevated role.
 *
 * Compares req.user.id against req.params.id (or a custom param name).
 *
 * Usage:  router.put('/:id', authenticate, requireSelf('admin'), handler)
 *
 * @param {...string} bypassRoles — roles that skip the self-check
 * @param {string}    paramName   — URL param to compare (default: 'id')
 */
const requireSelf = (bypassRoles = ['admin'], paramName = 'id') => (req, res, next) => {
  if (!req.user) {
    return res.status(500).json({
      success: false,
      code: 'MIDDLEWARE_ORDER_ERROR',
      message: 'requireSelf must be used after authenticate middleware.',
    });
  }

  const roles = Array.isArray(bypassRoles) ? bypassRoles : [bypassRoles];
  if (roles.includes(req.user.role)) return next();

  const resourceId = parseInt(req.params[paramName]);
  if (req.user.id !== resourceId) {
    return res.status(403).json({
      success: false,
      code: 'FORBIDDEN',
      message: 'You do not have permission to access this resource.',
    });
  }

  next();
};

module.exports = { authenticate, optionalAuth, requireRole, requireSelf };