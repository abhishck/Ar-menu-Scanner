const express = require('express');
const router = express.Router();
const { body } = require('express-validator');

const {
  createRestaurant,
  getMyRestaurants,
  getRestaurant,
  updateRestaurant,
  deleteRestaurant,
} = require('../controllers/restaurantController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

// Validation rules
const restaurantRules = [
  body('name').trim().notEmpty().withMessage('Restaurant name is required'),
  body('email').optional().isEmail().withMessage('Valid email required').normalizeEmail(),
  body('phone').optional().isMobilePhone().withMessage('Valid phone number required'),
  body('cuisine').optional().isArray().withMessage('Cuisine must be an array'),
];

const updateRules = [
  body('name').optional().trim().notEmpty().withMessage('Name cannot be empty'),
  body('email').optional().isEmail().withMessage('Valid email required').normalizeEmail(),
];

// All routes require authentication
router.use(protect);

router.route('/')
  .post(restaurantRules, validate, createRestaurant)
  .get(getMyRestaurants);

router.route('/:idOrSlug')
  .get(getRestaurant)
  .put(updateRules, validate, updateRestaurant)
  .delete(deleteRestaurant);

module.exports = router;
