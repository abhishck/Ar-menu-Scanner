const MenuItem = require('../models/MenuItem');
const Restaurant = require('../models/Restaurant');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { getPagination, paginateMeta } = require('../utils/paginate');

/**
 * Verify the restaurant belongs to the requesting admin
 */
const verifyRestaurantOwner = async (restaurantId, admin) => {
  const restaurant = await Restaurant.findById(restaurantId);
  if (!restaurant) return { error: 'Restaurant not found', status: 404 };
  if (
    admin.role !== 'superadmin' &&
    restaurant.owner.toString() !== admin._id.toString()
  ) {
    return { error: 'Access denied', status: 403 };
  }
  return { restaurant };
};

/**
 * POST /api/menu/:restaurantId
 * Add a new menu item
 */
const addMenuItem = async (req, res, next) => {
  try {
    const { error, status, restaurant } = await verifyRestaurantOwner(
      req.params.restaurantId,
      req.admin
    );
    if (error) return sendError(res, status, error);

    const item = await MenuItem.create({
      ...req.body,
      restaurant: restaurant._id,
    });

    return sendSuccess(res, 201, 'Menu item created', { item });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/menu/:restaurantId
 * Get all menu items for a restaurant (admin view — includes unavailable)
 */
const getMenuItems = async (req, res, next) => {
  try {
    const { error, status } = await verifyRestaurantOwner(req.params.restaurantId, req.admin);
    if (error) return sendError(res, status, error);

    const { page, limit, skip } = getPagination(req.query);
    const filter = { restaurant: req.params.restaurantId };

    // Optional filters
    if (req.query.category) filter.category = req.query.category;
    if (req.query.isAvailable !== undefined) filter.isAvailable = req.query.isAvailable === 'true';

    const [items, total] = await Promise.all([
      MenuItem.find(filter)
        .skip(skip)
        .limit(limit)
        .sort({ category: 1, sortOrder: 1, name: 1 })
        .lean(),
      MenuItem.countDocuments(filter),
    ]);

    return sendSuccess(res, 200, 'Menu items fetched', {
      items,
      meta: paginateMeta(total, page, limit),
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/menu/item/:itemId
 * Get a single menu item by ID
 */
const getMenuItem = async (req, res, next) => {
  try {
    const item = await MenuItem.findById(req.params.itemId).populate('restaurant', 'name slug owner');
    if (!item) return sendError(res, 404, 'Menu item not found');

    if (
      req.admin.role !== 'superadmin' &&
      item.restaurant.owner.toString() !== req.admin._id.toString()
    ) {
      return sendError(res, 403, 'Access denied');
    }

    return sendSuccess(res, 200, 'Menu item fetched', { item });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/menu/item/:itemId
 * Update a menu item
 */
const updateMenuItem = async (req, res, next) => {
  try {
    const item = await MenuItem.findById(req.params.itemId).populate('restaurant', 'owner');
    if (!item) return sendError(res, 404, 'Menu item not found');

    if (
      req.admin.role !== 'superadmin' &&
      item.restaurant.owner.toString() !== req.admin._id.toString()
    ) {
      return sendError(res, 403, 'Access denied');
    }

    // Prevent restaurant reassignment
    const { restaurant, ...updateData } = req.body;
    Object.assign(item, updateData);
    await item.save();

    return sendSuccess(res, 200, 'Menu item updated', { item });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/menu/item/:itemId
 * Delete a menu item
 */
const deleteMenuItem = async (req, res, next) => {
  try {
    const item = await MenuItem.findById(req.params.itemId).populate('restaurant', 'owner');
    if (!item) return sendError(res, 404, 'Menu item not found');

    if (
      req.admin.role !== 'superadmin' &&
      item.restaurant.owner.toString() !== req.admin._id.toString()
    ) {
      return sendError(res, 403, 'Access denied');
    }

    await item.deleteOne();
    return sendSuccess(res, 200, 'Menu item deleted');
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/menu/item/:itemId/availability
 * Toggle availability of a menu item
 */
const toggleAvailability = async (req, res, next) => {
  try {
    const item = await MenuItem.findById(req.params.itemId).populate('restaurant', 'owner');
    if (!item) return sendError(res, 404, 'Menu item not found');

    if (
      req.admin.role !== 'superadmin' &&
      item.restaurant.owner.toString() !== req.admin._id.toString()
    ) {
      return sendError(res, 403, 'Access denied');
    }

    item.isAvailable = !item.isAvailable;
    await item.save();

    return sendSuccess(res, 200, `Item marked as ${item.isAvailable ? 'available' : 'unavailable'}`, {
      item,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  addMenuItem,
  getMenuItems,
  getMenuItem,
  updateMenuItem,
  deleteMenuItem,
  toggleAvailability,
};
