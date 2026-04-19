const bycrypt = require("bcrypt");
const jwt = require('jsonwebtoken');
const prisma = require('../config/prisma');
const { successResponse, errorResponse } = require('../utils/helper');

const signToken = (user) =>
  jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );

const sanitizeUser = ({ password, ...user }) => user;

// POST /api/auth/register
const register = async (req, res) => {
  try {
    const { email, password, name } = req.body;

    if (!email || !password || !name) {
      return errorResponse(res, 'Email, password and name are required', 400);
    }
    if (password.length < 8) {
      return errorResponse(res, 'Password must be at least 8 characters', 400);
    }

    const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (existing) {
      return errorResponse(res, 'Email already registered', 409);
    }

    const hashedPassword = await bycrypt.hash(password, 12);
    const user = await prisma.user.create({
      data: { email: email.toLowerCase(), password: hashedPassword, name },
    });

    const token = signToken(user);
    return successResponse(res, { token, user: sanitizeUser(user) }, 201);
  } catch (err) {
    console.error('[register]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// POST /api/auth/login
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return errorResponse(res, 'Email and password are required', 400);
    }

    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (!user) {
      return errorResponse(res, 'Invalid credentials', 401);
    }

    const isMatch = await bycrypt.compare(password, user.password);
    if (!isMatch) {
      return errorResponse(res, 'Invalid credentials', 401);
    }

    const token = signToken(user);
    return successResponse(res, { token, user: sanitizeUser(user) });
  } catch (err) {
    console.error('[login]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// GET /api/auth/me
const getMe = async (req, res) => {
  return successResponse(res, sanitizeUser(req.user));
};

// PUT /api/auth/change-password
const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return errorResponse(res, 'Both currentPassword and newPassword are required', 400);
    }

    if (newPassword.length < 8) {
      return errorResponse(res, 'New password must be at least 8 characters', 400);
    }

    // ✅ Fetch full user (including password)
    const user = await prisma.user.findUnique({
      where: { id: req.user.id }
    });

    const isMatch = await bycrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return errorResponse(res, 'Current password is incorrect', 400);
    }

    const hashedPassword = await bycrypt.hash(newPassword, 12);

    await prisma.user.update({
      where: { id: req.user.id },
      data: { password: hashedPassword },
    });

    return successResponse(res, { message: 'Password updated successfully' });

  } catch (err) {
    console.error('[changePassword]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// PUT /api/auth/profile
const updateProfile = async (req, res) => {
  try {
    const { name } = req.body;
    if (!name) return errorResponse(res, 'Name is required', 400);

    const user = await prisma.user.update({
      where: { id: req.user.id },
      data: { name },
    });

    return successResponse(res, sanitizeUser(user));
  } catch (err) {
    console.error('[updateProfile]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

module.exports = { register, login, getMe, changePassword, updateProfile };