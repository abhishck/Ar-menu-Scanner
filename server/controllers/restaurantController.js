const Restaurant = require('../models/Restaurant');
const MenuItem = require('../models/MenuItem');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { getPagination, paginateMeta } = require('../utils/paginate');

/**
 * POST /api/restaurants
 * Create a new restaurant (admin only)
 */
const createRestaurant = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.create({ ...req.body, owner: req.admin._id });
    return sendSuccess(res, 201, 'Restaurant created', { restaurant });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/restaurants
 * List all restaurants owned by the logged-in admin
 */
const getMyRestaurants = async (req, res, next) => {
  try {
    const { page, limit, skip } = getPagination(req.query);
    const filter = { owner: req.admin._id };

    const [restaurants, total] = await Promise.all([
      Restaurant.find(filter).skip(skip).limit(limit).lean(),
      Restaurant.countDocuments(filter),
    ]);

    return sendSuccess(res, 200, 'Restaurants fetched', {
      restaurants,
      meta: paginateMeta(total, page, limit),
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/restaurants/:idOrSlug
 * Get restaurant by MongoDB ObjectId or slug (admin)
 */
const getRestaurant = async (req, res, next) => {
  try {
    const { idOrSlug } = req.params;
    const isObjectId = /^[a-f\d]{24}$/i.test(idOrSlug);
    const filter = isObjectId ? { _id: idOrSlug } : { slug: idOrSlug };

    const restaurant = await Restaurant.findOne(filter).lean();
    if (!restaurant) return sendError(res, 404, 'Restaurant not found');

    // Only owner or superadmin can access via admin route
    if (
      req.admin.role !== 'superadmin' &&
      restaurant.owner.toString() !== req.admin._id.toString()
    ) {
      return sendError(res, 403, 'Access denied');
    }

    return sendSuccess(res, 200, 'Restaurant fetched', { restaurant });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/restaurants/:id
 * Update restaurant details
 */
const updateRestaurant = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findById(req.params.id);
    if (!restaurant) return sendError(res, 404, 'Restaurant not found');

    if (
      req.admin.role !== 'superadmin' &&
      restaurant.owner.toString() !== req.admin._id.toString()
    ) {
      return sendError(res, 403, 'Access denied');
    }

    // Prevent owner field from being changed via update
    const { owner, ...updateData } = req.body;

    Object.assign(restaurant, updateData);
    await restaurant.save();

    return sendSuccess(res, 200, 'Restaurant updated', { restaurant });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/restaurants/:id
 * Delete restaurant and all its menu items
 */
const deleteRestaurant = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findById(req.params.id);
    if (!restaurant) return sendError(res, 404, 'Restaurant not found');

    if (
      req.admin.role !== 'superadmin' &&
      restaurant.owner.toString() !== req.admin._id.toString()
    ) {
      return sendError(res, 403, 'Access denied');
    }

    // Cascade delete menu items
    await MenuItem.deleteMany({ restaurant: restaurant._id });
    await restaurant.deleteOne();

    return sendSuccess(res, 200, 'Restaurant and all menu items deleted');
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/qr/:idOrSlug  ← PUBLIC
 * Fetch full menu for a restaurant via QR scan
 */
const getPublicMenu = async (req, res, next) => {
  try {
    const { idOrSlug } = req.params;
    const isObjectId = /^[a-f\d]{24}$/i.test(idOrSlug);
    const filter = { ...(isObjectId ? { _id: idOrSlug } : { slug: idOrSlug }), isActive: true };

    const restaurant = await Restaurant.findOne(filter)
      .select('-owner -__v')
      .lean();

    if (!restaurant) return sendError(res, 404, 'Restaurant not found or inactive');

    const menuItems = await MenuItem.find({
      restaurant: restaurant._id,
      isAvailable: true,
    })
      .select('-__v')
      .sort({ category: 1, sortOrder: 1, name: 1 })
      .lean();

    // Group items by category
    const menu = menuItems.reduce((acc, item) => {
      const cat = item.category || 'Uncategorized';
      if (!acc[cat]) acc[cat] = [];
      acc[cat].push(item);
      return acc;
    }, {});

    return sendSuccess(res, 200, 'Menu fetched successfully', { restaurant, menu });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createRestaurant,
  getMyRestaurants,
  getRestaurant,
  updateRestaurant,
  deleteRestaurant,
  getPublicMenu,
};
