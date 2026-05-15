const jwt = require('jsonwebtoken');

/**
 * Generate a signed JWT for an admin
 */
const generateToken = (adminId, role) => {
  return jwt.sign(
    { id: adminId, role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

module.exports = generateToken;
