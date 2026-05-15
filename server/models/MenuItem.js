const mongoose = require('mongoose');

const menuItemSchema = new mongoose.Schema(
  {
    restaurant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Restaurant',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Item name is required'],
      trim: true,
      maxlength: [150, 'Name cannot exceed 150 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price cannot be negative'],
    },
    currency: {
      type: String,
      default: 'USD',
      uppercase: true,
      maxlength: 3,
    },
    category: {
      type: String,
      trim: true,
      default: 'Uncategorized',
    },
    imageUrl: {
      type: String,
      default: null,
    },
    // AR / 3D model
    modelUrl: {
      type: String,
      default: null,
      // e.g. .glb / .gltf / .usdz file URL
    },
    modelFormat: {
      type: String,
      enum: ['glb', 'gltf', 'usdz', 'fbx', null],
      default: null,
    },
    // Dietary / tags
    tags: {
      type: [String],
      default: [],
    },
    isVeg: {
      type: Boolean,
      default: false,
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

// Compound index for fast menu queries
menuItemSchema.index({ restaurant: 1, category: 1, isAvailable: 1 });

module.exports = mongoose.model('MenuItem', menuItemSchema);
