const Admin = require('../models/Admin');
const generateToken = require('../utils/generateToken');
const { sendSuccess, sendError } = require('../utils/apiResponse');

/**
 * POST /api/auth/register
 * Register a new admin
 */
const register = async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body;

    const existing = await Admin.findOne({ email });
    if (existing) {
      return sendError(res, 409, 'An admin with this email already exists');
    }

    const admin = await Admin.create({ name, email, password, role });
    const token = generateToken(admin._id, admin.role);

    return sendSuccess(res, 201, 'Admin registered successfully', {
      token,
      admin: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/auth/login
 * Login with email + password
 */
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const admin = await Admin.findOne({ email }).select('+password');
    if (!admin || !(await admin.matchPassword(password))) {
      return sendError(res, 401, 'Invalid email or password');
    }

    if (!admin.isActive) {
      return sendError(res, 403, 'Account is deactivated, contact support');
    }

    const token = generateToken(admin._id, admin.role);

    return sendSuccess(res, 200, 'Login successful', {
      token,
      admin: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/auth/me
 * Get current logged-in admin profile
 */
const getMe = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Profile fetched', { admin: req.admin });
  } catch (err) {
    next(err);
  }
};

module.exports = { register, login, getMe };
