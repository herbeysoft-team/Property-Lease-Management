const jwt = require('jsonwebtoken');
const db  = require('../utils/db');

const extractToken = (req) => {
  const h = req.headers.authorization;
  return h && h.startsWith('Bearer ') ? h.split(' ')[1].trim() : null;
};

const authenticate = async (req, res, next) => {
  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({
      success: false,
      code: 'NO_TOKEN',
      message: 'No authentication token provided'
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Load user from DB
    const [rows] = await db.query(
      'SELECT id, email, name, role, createdAt, updatedAt FROM user WHERE id = ?',
      [decoded.id]
    );

    if (!rows.length) {
      return res.status(401).json({
        success: false,
        code: 'ACCOUNT_NOT_FOUND',
        message: 'Account not found.'
      });
    }

    req.user     = rows[0];
    req.rawToken = token;
    req.tokenExp = decoded.exp;

    next();

  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        code: 'TOKEN_EXPIRED',
        message: 'Token has expired. Please log in again.'
      });
    }

    if (err.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        code: 'TOKEN_INVALID',
        message: 'Invalid token.'
      });
    }

    if (err.name === 'NotBeforeError') {
      return res.status(401).json({
        success: false,
        code: 'TOKEN_NOT_ACTIVE',
        message: 'Token is not yet active.'
      });
    }

    console.error('[authenticate]', err);
    return res.status(500).json({
      success: false,
      code: 'AUTH_ERROR',
      message: 'Authentication error.'
    });
  }
};

const optionalAuth = async (req, res, next) => {
  const token = extractToken(req);
  if (!token) return next();

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const [rows] = await db.query(
      'SELECT id, email, name, role FROM user WHERE id = ?',
      [decoded.id]
    );

    if (rows.length) {
      req.user     = rows[0];
      req.rawToken = token;
      req.tokenExp = decoded.exp;
    }

  } catch {
    // silently ignore errors
  }

  next();
};

const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) {
    return res.status(500).json({
      success: false,
      message: 'requireRole must be used after authenticate.'
    });
  }

  if (!roles.includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      code: 'FORBIDDEN',
      message: `Required role: ${roles.join(' or ')}`
    });
  }

  next();
};

const requireSelf = (bypassRoles = ['admin'], paramName = 'id') => (req, res, next) => {
  if (!req.user) {
    return res.status(500).json({
      success: false,
      message: 'requireSelf must be used after authenticate.'
    });
  }

  const roles = Array.isArray(bypassRoles) ? bypassRoles : [bypassRoles];

  if (roles.includes(req.user.role)) return next();

  if (req.user.id !== parseInt(req.params[paramName])) {
    return res.status(403).json({
      success: false,
      code: 'FORBIDDEN',
      message: 'Access denied.'
    });
  }

  next();
};

module.exports = { authenticate, optionalAuth, requireRole, requireSelf };