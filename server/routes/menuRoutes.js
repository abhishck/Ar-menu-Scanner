const express = require('express');
const router = express.Router();
const { body } = require('express-validator');

const {
  addMenuItem,
  getMenuItems,
  getMenuItem,
  updateMenuItem,
  deleteMenuItem,
  toggleAvailability,
} = require('../controllers/menuController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

// Validation rules
const itemRules = [
  body('name').trim().notEmpty().withMessage('Item name is required'),
  body('price')
    .isFloat({ min: 0 })
    .withMessage('Price must be a non-negative number'),
  body('description').optional().trim(),
  body('category').optional().trim(),
  body('imageUrl').optional().isURL().withMessage('imageUrl must be a valid URL'),
  body('modelUrl').optional().isURL().withMessage('modelUrl must be a valid URL'),
  body('modelFormat')
    .optional()
    .isIn(['glb', 'gltf', 'usdz', 'fbx'])
    .withMessage('modelFormat must be one of: glb, gltf, usdz, fbx'),
  body('isVeg').optional().isBoolean().withMessage('isVeg must be boolean'),
  body('tags').optional().isArray().withMessage('tags must be an array'),
  body('sortOrder').optional().isInt().withMessage('sortOrder must be an integer'),
];

const updateRules = [
  body('name').optional().trim().notEmpty().withMessage('Name cannot be empty'),
  body('price').optional().isFloat({ min: 0 }).withMessage('Price must be non-negative'),
  body('imageUrl').optional().isURL().withMessage('imageUrl must be a valid URL'),
  body('modelUrl').optional().isURL().withMessage('modelUrl must be a valid URL'),
  body('modelFormat')
    .optional()
    .isIn(['glb', 'gltf', 'usdz', 'fbx'])
    .withMessage('modelFormat must be one of: glb, gltf, usdz, fbx'),
];

// All routes require authentication
router.use(protect);

// Per-restaurant item management
router.route('/:restaurantId')
  .post(itemRules, validate, addMenuItem)
  .get(getMenuItems);

// Individual item operations
router.route('/item/:itemId')
  .get(getMenuItem)
  .put(updateRules, validate, updateMenuItem)
  .delete(deleteMenuItem);

router.patch('/item/:itemId/availability', toggleAvailability);

module.exports = router;
