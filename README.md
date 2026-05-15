# QR-Based AR Restaurant Menu — Backend API

Production-ready REST API for a QR-code-driven augmented reality restaurant menu system. Admins manage restaurants and 3D-model-linked menu items. Customers scan a QR code to fetch the live menu with AR model URLs — no login required.

---

## Table of Contents

- [Tech Stack](#tech-stack)
- [Folder Structure](#folder-structure)
- [Quick Start](#quick-start)
- [Environment Variables](#environment-variables)
- [Database Design](#database-design)
- [Authentication](#authentication)
- [API Reference](#api-reference)
  - [Auth](#auth-routes)
  - [Restaurants](#restaurant-routes)
  - [Menu Items](#menu-item-routes)
  - [QR Public Access](#qr-public-route)
- [Error Handling](#error-handling)
- [Rate Limiting](#rate-limiting)
- [Response Format](#response-format)

---

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js ≥ 18 |
| Framework | Express.js |
| Database | MongoDB + Mongoose |
| Auth | JWT (jsonwebtoken) |
| Validation | express-validator |
| Security | helmet, cors, bcryptjs |
| Dev | nodemon, morgan |

---

## Folder Structure

```
qr-ar-menu/
├── config/
│   ├── db.js               # MongoDB connection
│   └── constants.js        # App-wide constants
├── controllers/
│   ├── authController.js   # Register, login, me
│   ├── restaurantController.js  # CRUD + public QR fetch
│   └── menuController.js   # Menu item CRUD
├── middleware/
│   ├── auth.js             # JWT protect + role guard
│   ├── errorHandler.js     # Global error handler
│   ├── rateLimiter.js      # Express rate limit configs
│   └── validate.js         # express-validator collector
├── models/
│   ├── Admin.js            # Admin schema (hashed password)
│   ├── Restaurant.js       # Restaurant schema (auto-slug)
│   └── MenuItem.js         # Menu item schema (AR model URL)
├── routes/
│   ├── authRoutes.js       # /api/auth
│   ├── restaurantRoutes.js # /api/restaurants
│   ├── menuRoutes.js       # /api/menu
│   └── qrRoutes.js         # /api/qr (public)
├── utils/
│   ├── apiResponse.js      # sendSuccess / sendError helpers
│   ├── generateToken.js    # JWT sign helper
│   └── paginate.js         # Pagination builder
├── app.js                  # Express app (middleware + routes)
├── server.js               # Entry point (DB connect + listen)
├── package.json
├── .env.example
└── .gitignore
```

---

## Quick Start

```bash
# 1. Clone and install
git clone <repo-url>
cd qr-ar-menu
npm install

# 2. Configure environment
cp .env.example .env
# Edit .env with your MongoDB URI and JWT secret

# 3. Run in development
npm run dev

# 4. Run in production
npm start
```

Server starts on `http://localhost:5000` by default.

Health check: `GET /health`

---

## Environment Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `PORT` | No | `5000` | Server port |
| `NODE_ENV` | No | `development` | `development` or `production` |
| `MONGO_URI` | **Yes** | — | MongoDB connection string |
| `JWT_SECRET` | **Yes** | — | Long random secret for signing JWTs |
| `JWT_EXPIRES_IN` | No | `7d` | Token TTL (e.g. `1d`, `7d`, `2h`) |
| `CORS_ORIGIN` | No | `*` | Allowed CORS origin(s) |
| `RATE_LIMIT_WINDOW_MS` | No | `900000` | Rate limit window in ms (15 min) |
| `RATE_LIMIT_MAX` | No | `100` | Max requests per window |

---

## Database Design

### Admin
| Field | Type | Notes |
|---|---|---|
| `_id` | ObjectId | Auto |
| `name` | String | Required |
| `email` | String | Unique, lowercase |
| `password` | String | bcrypt hashed, never returned |
| `role` | String | `admin` \| `superadmin` |
| `isActive` | Boolean | Soft disable |
| `createdAt` | Date | Auto |

### Restaurant
| Field | Type | Notes |
|---|---|---|
| `_id` | ObjectId | Auto |
| `name` | String | Required |
| `slug` | String | Auto-generated, unique |
| `description` | String | |
| `logo` | String | URL |
| `address` | Object | street, city, state, country, zip |
| `phone` | String | |
| `email` | String | |
| `cuisine` | [String] | e.g. `["Italian","Pizza"]` |
| `isActive` | Boolean | Inactive restaurants hidden from QR |
| `owner` | ObjectId | Ref → Admin |
| `qrCodeUrl` | String | Optional stored QR image URL |
| `createdAt` | Date | Auto |

### MenuItem
| Field | Type | Notes |
|---|---|---|
| `_id` | ObjectId | Auto |
| `restaurant` | ObjectId | Ref → Restaurant |
| `name` | String | Required |
| `description` | String | |
| `price` | Number | Required, ≥ 0 |
| `currency` | String | Default `USD` |
| `category` | String | e.g. `"Starters"` |
| `imageUrl` | String | Dish photo URL |
| `modelUrl` | String | **3D model URL** (.glb/.gltf/.usdz) |
| `modelFormat` | String | `glb` \| `gltf` \| `usdz` \| `fbx` |
| `tags` | [String] | e.g. `["spicy","popular"]` |
| `isVeg` | Boolean | Vegetarian flag |
| `isAvailable` | Boolean | Hides from public QR view if false |
| `sortOrder` | Number | Lower = shown first |
| `createdAt` | Date | Auto |

**Relationships:**
```
Admin (1) ──owns──> Restaurant (many)
Restaurant (1) ──has──> MenuItem (many)
```

---

## Authentication

The API uses **Bearer token JWT** authentication.

Include the token in the `Authorization` header for all protected routes:

```
Authorization: Bearer <your_jwt_token>
```

Tokens are returned on `/api/auth/register` and `/api/auth/login`.
Token TTL is controlled by `JWT_EXPIRES_IN`.

---

## API Reference

### Base URL
```
http://localhost:5000/api
```

---

### Auth Routes
**Base path:** `/api/auth`

---

#### `POST /api/auth/register`
Register a new admin account.

**Auth required:** No

**Request body:**
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "secret123",
  "role": "admin"
}
```

| Field | Type | Required | Notes |
|---|---|---|---|
| `name` | string | Yes | |
| `email` | string | Yes | Must be valid email |
| `password` | string | Yes | Min 8 chars, must contain a digit |
| `role` | string | No | `admin` (default) or `superadmin` |

**Success response `201`:**
```json
{
  "success": true,
  "message": "Admin registered successfully",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI...",
    "admin": {
      "id": "665f...",
      "name": "John Doe",
      "email": "john@example.com",
      "role": "admin"
    }
  }
}
```

---

#### `POST /api/auth/login`
Login and receive a JWT.

**Auth required:** No

**Request body:**
```json
{
  "email": "john@example.com",
  "password": "secret123"
}
```

**Success response `200`:**
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI...",
    "admin": {
      "id": "665f...",
      "name": "John Doe",
      "email": "john@example.com",
      "role": "admin"
    }
  }
}
```

---

#### `GET /api/auth/me`
Get the currently authenticated admin's profile.

**Auth required:** Yes

**Success response `200`:**
```json
{
  "success": true,
  "message": "Profile fetched",
  "data": {
    "admin": {
      "_id": "665f...",
      "name": "John Doe",
      "email": "john@example.com",
      "role": "admin",
      "isActive": true
    }
  }
}
```

---

### Restaurant Routes
**Base path:** `/api/restaurants`
**Auth required:** Yes (all routes)

---

#### `POST /api/restaurants`
Create a new restaurant. The `owner` is set automatically from the JWT.

**Request body:**
```json
{
  "name": "The Golden Fork",
  "description": "Fine dining in the heart of the city",
  "logo": "https://cdn.example.com/logo.png",
  "phone": "+1-555-0100",
  "email": "contact@goldenfork.com",
  "cuisine": ["Italian", "Mediterranean"],
  "address": {
    "street": "123 Main St",
    "city": "New York",
    "state": "NY",
    "country": "USA",
    "zip": "10001"
  }
}
```

| Field | Type | Required |
|---|---|---|
| `name` | string | **Yes** |
| `description` | string | No |
| `logo` | string (URL) | No |
| `phone` | string | No |
| `email` | string | No |
| `cuisine` | string[] | No |
| `address` | object | No |

**Success response `201`:**
```json
{
  "success": true,
  "message": "Restaurant created",
  "data": {
    "restaurant": {
      "_id": "665f...",
      "name": "The Golden Fork",
      "slug": "the-golden-fork",
      ...
    }
  }
}
```

---

#### `GET /api/restaurants`
List all restaurants owned by the authenticated admin.

**Query params:**

| Param | Type | Default | Description |
|---|---|---|---|
| `page` | integer | `1` | Page number |
| `limit` | integer | `20` | Items per page (max 100) |

**Success response `200`:**
```json
{
  "success": true,
  "message": "Restaurants fetched",
  "data": {
    "restaurants": [...],
    "meta": {
      "total": 5,
      "page": 1,
      "limit": 20,
      "totalPages": 1,
      "hasNextPage": false,
      "hasPrevPage": false
    }
  }
}
```

---

#### `GET /api/restaurants/:idOrSlug`
Get a single restaurant by its MongoDB ObjectId or slug.

**Params:**
- `:idOrSlug` — e.g. `665fabc123...` or `the-golden-fork`

**Success response `200`:**
```json
{
  "success": true,
  "message": "Restaurant fetched",
  "data": { "restaurant": { ... } }
}
```

---

#### `PUT /api/restaurants/:id`
Update restaurant details. Owner cannot be changed.

**Request body:** (all fields optional)
```json
{
  "name": "The Silver Fork",
  "phone": "+1-555-0199",
  "isActive": false
}
```

**Success response `200`:** Updated restaurant object.

---

#### `DELETE /api/restaurants/:id`
Delete a restaurant **and all its menu items** (cascade).

**Success response `200`:**
```json
{
  "success": true,
  "message": "Restaurant and all menu items deleted",
  "data": {}
}
```

---

### Menu Item Routes
**Base path:** `/api/menu`
**Auth required:** Yes (all routes)

---

#### `POST /api/menu/:restaurantId`
Add a new menu item to a restaurant.

**Params:**
- `:restaurantId` — ObjectId of the restaurant

**Request body:**
```json
{
  "name": "Truffle Risotto",
  "description": "Creamy arborio rice with black truffle shavings",
  "price": 28.50,
  "currency": "USD",
  "category": "Mains",
  "imageUrl": "https://cdn.example.com/risotto.jpg",
  "modelUrl": "https://models.example.com/risotto.glb",
  "modelFormat": "glb",
  "isVeg": true,
  "tags": ["popular", "truffle"],
  "sortOrder": 1
}
```

| Field | Type | Required | Notes |
|---|---|---|---|
| `name` | string | **Yes** | |
| `price` | number | **Yes** | ≥ 0 |
| `description` | string | No | |
| `currency` | string | No | Default `USD` |
| `category` | string | No | Used for grouping |
| `imageUrl` | string (URL) | No | Dish photo |
| `modelUrl` | string (URL) | No | **3D/AR model file** |
| `modelFormat` | string | No | `glb`, `gltf`, `usdz`, `fbx` |
| `isVeg` | boolean | No | |
| `tags` | string[] | No | |
| `sortOrder` | integer | No | Lower = higher position |
| `isAvailable` | boolean | No | Default `true` |

**Success response `201`:** Created item object.

---

#### `GET /api/menu/:restaurantId`
Get all menu items for a restaurant (admin view — includes unavailable items).

**Query params:**

| Param | Type | Description |
|---|---|---|
| `page` | integer | Pagination |
| `limit` | integer | Items per page |
| `category` | string | Filter by category name |
| `isAvailable` | boolean | `true` or `false` |

**Success response `200`:**
```json
{
  "success": true,
  "message": "Menu items fetched",
  "data": {
    "items": [...],
    "meta": { "total": 12, "page": 1, ... }
  }
}
```

---

#### `GET /api/menu/item/:itemId`
Get a single menu item by ID.

**Success response `200`:** Item object with populated restaurant name/slug.

---

#### `PUT /api/menu/item/:itemId`
Update a menu item. Restaurant cannot be reassigned.

**Request body:** (all fields optional)
```json
{
  "price": 31.00,
  "modelUrl": "https://models.example.com/risotto-v2.glb",
  "isAvailable": false
}
```

**Success response `200`:** Updated item object.

---

#### `DELETE /api/menu/item/:itemId`
Permanently delete a menu item.

**Success response `200`:**
```json
{
  "success": true,
  "message": "Menu item deleted",
  "data": {}
}
```

---

#### `PATCH /api/menu/item/:itemId/availability`
Toggle `isAvailable` between `true` / `false` without sending a body.

**Success response `200`:**
```json
{
  "success": true,
  "message": "Item marked as unavailable",
  "data": { "item": { "isAvailable": false, ... } }
}
```

---

### QR Public Route
**Base path:** `/api/qr`
**Auth required:** No — this is the customer-facing endpoint triggered by QR scan.

---

#### `GET /api/qr/:idOrSlug`
Fetch the full active menu for a restaurant. Only `isAvailable: true` items are returned. Items are grouped by **category**.

**Params:**
- `:idOrSlug` — Restaurant ObjectId or slug (printed on QR code)

**Example QR URL:** `https://yourapi.com/api/qr/the-golden-fork`

**Success response `200`:**
```json
{
  "success": true,
  "message": "Menu fetched successfully",
  "data": {
    "restaurant": {
      "_id": "665f...",
      "name": "The Golden Fork",
      "slug": "the-golden-fork",
      "description": "Fine dining in the heart of the city",
      "logo": "https://cdn.example.com/logo.png",
      "cuisine": ["Italian", "Mediterranean"],
      "address": { "city": "New York", ... }
    },
    "menu": {
      "Starters": [
        {
          "_id": "665f...",
          "name": "Bruschetta",
          "price": 9.50,
          "imageUrl": "https://cdn.example.com/bruschetta.jpg",
          "modelUrl": "https://models.example.com/bruschetta.glb",
          "modelFormat": "glb",
          "isVeg": true,
          "tags": ["popular"]
        }
      ],
      "Mains": [
        {
          "_id": "665f...",
          "name": "Truffle Risotto",
          "price": 28.50,
          "modelUrl": "https://models.example.com/risotto.glb",
          "modelFormat": "glb",
          ...
        }
      ]
    }
  }
}
```

The frontend AR layer reads `modelUrl` and `modelFormat` to render the 3D dish preview using WebXR / model-viewer or a native AR SDK.

---

## Error Handling

All errors follow the same envelope:

```json
{
  "success": false,
  "message": "Human-readable error message",
  "errors": [ ... ]  // only present for validation errors
}
```

| HTTP Code | Meaning |
|---|---|
| `200` | OK |
| `201` | Created |
| `400` | Bad request / invalid ObjectId |
| `401` | Unauthorized (missing or invalid token) |
| `403` | Forbidden (wrong role or not your resource) |
| `404` | Resource not found |
| `409` | Conflict (duplicate email/slug) |
| `422` | Validation failed |
| `429` | Too many requests |
| `500` | Internal server error |

**Validation error example:**
```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    { "msg": "Price must be a non-negative number", "path": "price", "location": "body" }
  ]
}
```

---

## Rate Limiting

| Route group | Window | Max requests |
|---|---|---|
| `/api/auth/*` | 15 min | 20 |
| All other `/api/*` | Configurable via `.env` | 100 (default) |

Exceeding limits returns `429 Too Many Requests`.

---

## Response Format

Every response uses a consistent envelope:

```json
{
  "success": true | false,
  "message": "...",
  "data": { ... }
}
```

Paginated responses include a `meta` key inside `data`:

```json
"meta": {
  "total": 50,
  "page": 2,
  "limit": 20,
  "totalPages": 3,
  "hasNextPage": true,
  "hasPrevPage": true
}
```

---

## Frontend AR Integration

The `modelUrl` field on each `MenuItem` is designed to be passed directly to an AR renderer:

```html
<!-- Google model-viewer (Web AR) -->
<model-viewer
  src="{{ item.modelUrl }}"
  ar
  ar-modes="webxr scene-viewer quick-look"
  camera-controls
  auto-rotate>
</model-viewer>
```

Recommended model formats by platform:

| Platform | Format |
|---|---|
| Web (WebXR) | `.glb` |
| Android (Scene Viewer) | `.glb` |
| iOS (Quick Look) | `.usdz` |

Host your 3D models on a CDN with CORS enabled so the browser can load them cross-origin.
#   A r - m e n u - S c a n n e r  
 