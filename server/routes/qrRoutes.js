const express = require('express');
const router = express.Router();

const { getPublicMenu } = require('../controllers/restaurantController');
const { apiLimiter } = require('../middleware/rateLimiter');

// Public — no auth required. Rate-limited to prevent abuse.
router.get('/:idOrSlug', apiLimiter, getPublicMenu);

module.exports = router;
