const bcrypt = require('bcrypt');
const jwt    = require('jsonwebtoken');
const db     = require('../utils/db');
const { successResponse, errorResponse } = require('../utils/helper');

const signToken = (user) =>
  jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );

const sanitize = ({ password, ...u }) => u;

// POST /api/auth/register
const register = async (req, res) => {
  try {
    const { email, password, name } = req.body;

    if (!email || !password || !name)
      return errorResponse(res, 'Email, password and name are required', 400);

    if (password.length < 8)
      return errorResponse(res, 'Password must be at least 8 characters', 400);

    const [existing] = await db.query(
      'SELECT id FROM user WHERE email = ?',
      [email.toLowerCase()]
    );

    if (existing.length)
      return errorResponse(res, 'Email already registered', 409);

    const hash = await bcrypt.hash(password, 12);

    const [result] = await db.query(
      'INSERT INTO user (email, password, name, role) VALUES (?, ?, ?, ?)',
      [email.toLowerCase(), hash, name, 'admin']
    );

    const [rows] = await db.query(
      'SELECT id, email, name, role, createdAt, updatedAt FROM user WHERE id = ?',
      [result.insertId]
    );

    const token = signToken(rows[0]);

    return successResponse(res, { token, user: rows[0] }, 201);

  } catch (err) {
    console.error('[register]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// POST /api/auth/login
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password)
      return errorResponse(res, 'Email and password are required', 400);

    const [rows] = await db.query(
      'SELECT * FROM user WHERE email = ?',
      [email.toLowerCase()]
    );

    if (!rows.length)
      return errorResponse(res, 'Invalid credentials', 401);

    const isMatch = await bcrypt.compare(password, rows[0].password);

    if (!isMatch)
      return errorResponse(res, 'Invalid credentials', 401);

    const token = signToken(rows[0]);

    return successResponse(res, {
      token,
      user: sanitize(rows[0])
    });

  } catch (err) {
    console.error('[login]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// GET /api/auth/me
const getMe = async (req, res) => {
  return successResponse(res, req.user);
};

// POST /api/auth/logout
const logout = async (req, res) => {
  // No Redis → logout is handled client-side
  return successResponse(res, {
    message: 'Logged out successfully'
  });
};

// PUT /api/auth/change-password
const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword)
      return errorResponse(res, 'Both fields are required', 400);

    if (newPassword.length < 8)
      return errorResponse(res, 'New password must be at least 8 characters', 400);

    const [rows] = await db.query(
      'SELECT password FROM user WHERE id = ?',
      [req.user.id]
    );

    if (!rows.length)
      return errorResponse(res, 'User not found', 404);

    const isMatch = await bcrypt.compare(
      currentPassword,
      rows[0].password
    );

    if (!isMatch)
      return errorResponse(res, 'Current password is incorrect', 400);

    const hash = await bcrypt.hash(newPassword, 12);

    await db.query(
      'UPDATE user SET password = ? WHERE id = ?',
      [hash, req.user.id]
    );

    return successResponse(res, {
      message: 'Password updated. Please log in again.'
    });

  } catch (err) {
    console.error('[changePassword]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// PUT /api/auth/profile
const updateProfile = async (req, res) => {
  try {
    const { name } = req.body;

    if (!name)
      return errorResponse(res, 'Name is required', 400);

    await db.query(
      'UPDATE user SET name = ? WHERE id = ?',
      [name, req.user.id]
    );

    const [rows] = await db.query(
      'SELECT id, email, name, role, createdAt, updatedAt FROM user WHERE id = ?',
      [req.user.id]
    );

    return successResponse(res, rows[0]);

  } catch (err) {
    console.error('[updateProfile]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

module.exports = {
  register,
  login,
  getMe,
  logout,
  changePassword,
  updateProfile
};