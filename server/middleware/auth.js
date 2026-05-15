const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
const { sendError } = require('../utils/apiResponse');

/**
 * Protect routes — verifies JWT and attaches admin to req
 */
const protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization?.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return sendError(res, 401, 'Not authorised, no token provided');
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const admin = await Admin.findById(decoded.id).select('-password');

    if (!admin || !admin.isActive) {
      return sendError(res, 401, 'Account not found or deactivated');
    }

    req.admin = admin;
    next();
  } catch {
    return sendError(res, 401, 'Not authorised, token invalid or expired');
  }
};

/**
 * Role guard — restrict to specific roles
 * Usage: authorize('superadmin')
 */
const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.admin.role)) {
    return sendError(res, 403, `Role '${req.admin.role}' is not permitted to perform this action`);
  }
  next();
};

module.exports = { protect, authorize };
