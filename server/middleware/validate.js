const { validationResult } = require('express-validator');
const { sendError } = require('../utils/apiResponse');

/**
 * Collect express-validator errors and short-circuit if any exist
 */
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return sendError(res, 422, 'Validation failed', errors.array());
  }
  next();
};

module.exports = validate;
