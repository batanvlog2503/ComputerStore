# PC Store
# Please wait 1 minute while the website loads the data.

## 🌐 Live Demo

| | Link |
| --- | --- |
| Frontend | https://pcstore-frontend.vercel.app/ |
| Backend API | https://pcstore-4pes.onrender.com/ |

### Test accounts

| Role | Email | Password |
| --- | --- | --- |
| User | tanden1357@gmail.com | Phamtan2503@ |
| Admin | tantanai2503@gmail.com | 123456 |

A full-stack e-commerce web application for selling laptops, PC components, and related computer products. PC Store provides a customer storefront (browse, cart, checkout, order tracking) and an admin panel (catalog, orders, users, vouchers, customer questions).

The system is a **React SPA** talking to a **NestJS REST API** backed by **MongoDB**.

---

## Screenshots

| Home | Product detail |
| --- | --- |
| ![Home](docs/screenshots/home.png) | ![Product detail](docs/screenshots/product-detail.png) |

| Cart | Checkout |
| --- | --- |
| ![Cart](docs/screenshots/cart.png) | ![Checkout](docs/screenshots/checkout.png) |

| Payment (bank transfer QR) | Orders |
| --- | --- |
| ![Payment](docs/screenshots/payment.png) | ![Orders](docs/screenshots/orders.png) |

| Admin dashboard |
| --- |
| ![Admin dashboard](docs/screenshots/admin-dashboard.png) |

---

## 1. Overview

PC Store sells products that come in several hardware configurations (CPU, RAM, storage, GPU, screen). Each configuration is a **variant** with its own SKU, price, discount price and stock.

| Aspect | Description |
| --- | --- |
| Application type | Full-stack e-commerce web application |
| Roles | `user` (customer) and `admin` |
| Payments | Cash on delivery (COD) and bank transfer via SePay (QR + webhook) |
| API style | REST JSON, routes mounted at the root (`/auth`, `/product`, `/order`, ...) |
| Deployment | Frontend on Vercel, backend on Render, database on MongoDB Atlas |

---

## 2. Features

### Customer
- Browse product variants with filters (use case, brand, price, CPU, RAM, storage, GPU, screen size, resolution, in-stock) and sorting
- Product detail with variant selection, images, price and stock status
- Cart with stock validation
- Checkout with saved addresses, order note and payment method
- Claim vouchers and apply two at once: one **product** voucher and one **shipping** voucher
- Order history, order detail, cancel pending orders
- Profile and address book (max 5 addresses, one default)
- Wishlist
- Bank transfer page with QR code and automatic payment status polling (every 3 seconds, 15-minute window)
- Contact form and product Q&A

### Admin
- Dashboard: revenue chart, orders chart, order status statistics, latest and top-selling products
- Users: list, search, filter, create, change status (`active` / `inactive` / `blocked`)
- Orders: list, filter, detail, update status
- Products: create, edit, soft delete, image upload, variants
- Categories (tree), brands (logo upload), vouchers
- Customer questions: reply, hide, delete; contact messages

---

## 3. Tech Stack

### Frontend
| Technology | Purpose |
| --- | --- |
| React 19 | UI |
| Vite 8 | Build tool and dev server |
| React Router DOM 7 | Routing |
| Axios | HTTP client with token-refresh interceptor |
| Sass, React Icons | Styling and icons |
| Oxlint | Linting |

### Backend (`backend-nest`)
| Technology | Purpose |
| --- | --- |
| NestJS 12 (ESM) | Framework: modules, dependency injection, guards, pipes, filters |
| Mongoose 9 + `@nestjs/mongoose` | MongoDB ODM, schemas defined with decorators |
| `@nestjs/jwt`, `passport-jwt` | JWT authentication |
| bcrypt | Password hashing |
| class-validator, class-transformer | DTO validation |
| Multer | Image upload |
| slugify | Slug generation |
| Oxlint, Prettier | Lint and format |

### Infrastructure
Vercel (frontend), Render (backend), MongoDB Atlas (database), SePay (bank transfer webhook).

---

## 4. Project Structure

```
PCStore-nestjs/
├── frontend/                  # React SPA
│   └── src/
│       ├── admin/             # Admin pages (dashboard, products, orders, ...)
│       ├── pages/             # Customer pages (home, cart, checkout, payment, ...)
│       ├── layouts/           # MainLayout, AdminLayout
│       ├── components/layout/ # Header, Footer
│       ├── errors/            # 401, 403, 404, 500, ... pages
│       ├── utils/             # axiosInstance, ProtectRoute
│       └── App.jsx            # Route definitions
│
├── backend-nest/              # NestJS API
│   ├── docs/API-MAPPING.md    # Endpoint reference
│   └── src/
│       ├── main.ts            # Bootstrap: pipe, filter, CORS, static files, request log
│       ├── app.module.ts      # Root module (17 feature modules)
│       ├── dns.config.ts      # Public DNS so mongodb+srv resolves on Windows
│       ├── common/            # ApiResponse, upload options, utils, validators
│       ├── decorators/        # @Roles(), @CurrentUser()
│       ├── guard/             # JwtAuthGuard, OptionalJwtAuthGuard, RolesGuard
│       ├── strategy/          # JwtStrategy
│       ├── pipes/             # ValidationPipe, ParseObjectIdPipe
│       ├── exceptions/        # AllExceptionsFilter
│       ├── schemas/           # 18 Mongoose schemas + MODELS registry (index.ts)
│       └── modules/<name>/    # controller, service, module, dto/, enums/
│
├── docs/screenshots/
└── README.md
```

---

## 5. Backend Architecture

Each feature is a Nest module with a controller (HTTP), a service (business logic) and DTOs (validation). Mongoose models are injected with `@InjectModel`.

### Request lifecycle

```
Request
  → request logger (method, url, status, time)
  → JwtAuthGuard        verifies the token and sets req.user
  → RolesGuard          compares @Roles(...) with req.user.role
  → Pipes               ValidationPipe (DTO), ParseObjectIdPipe (:id)
  → Interceptor         Multer for file uploads
  → Controller → Service → Mongoose model
  → ApiResponse.ok(...) { success: true, message, ...data }
Any error → AllExceptionsFilter → { success: false, message, errors? }
```

### Building blocks

| Piece | Role |
| --- | --- |
| `MODELS` (`schemas/index.ts`) | One place that exports `{ name, schema }` for every model, used as `MongooseModule.forFeature([MODELS.Order, ...])` |
| `JwtAuthGuard` + `JwtStrategy` | Verifies the Bearer token, reloads the user from the database (no password leaked, blocked users rejected immediately) and sets `req.user` |
| `OptionalJwtAuthGuard` | Same, but anonymous requests are allowed (`req.user` is `undefined`) |
| `@Roles(...)` + `RolesGuard` | `@Roles` only labels a route; `RolesGuard` reads the label and returns 403 when the role does not match |
| `@CurrentUser()` | Parameter decorator that returns `req.user` |
| `ParseObjectIdPipe` | Rejects malformed ids with 400 before they reach Mongoose |
| `AllExceptionsFilter` | Single place that formats errors, maps Mongo errors (cast, validation, duplicate key) to 400, logs 5xx as errors and 4xx as warnings |

### Response format

```json
{ "success": true,  "message": "...", "<key>": "data" }
{ "success": false, "message": "...", "errors": { "field": "..." } }
```

Business errors return **400**, not 401/403, because the frontend `axiosInstance` treats 401/403 as an expired session and tries to refresh the token.

---

## 6. Authentication & Authorization

- **Register** `POST /auth/register`: bcrypt hash (10 rounds), role `user`, a cart is created automatically.
- **Login** `POST /auth/login`: returns `accessToken` (8h) and `refreshToken` (3d) in the response body. Blocked users cannot log in. A new login removes the user's previous refresh tokens (one session per user).
- **Refresh** `POST /auth/refresh-token`: the refresh token must exist in the database. It is deleted and a new pair is issued (**rotation**, each refresh token works once; a random `jti` keeps tokens unique).
- **Logout** `POST /auth/logout`: deletes the refresh token.
- **Authorization**: `@UseGuards(JwtAuthGuard, RolesGuard)` with `@Roles(UserRole.ADMIN)` or `@Roles(UserRole.USER)`. A route without `@Roles` only needs a valid login.
- The frontend stores `accessToken`, `refreshToken` and `user` in `localStorage` and refreshes the token automatically on 401/403.

---

## 7. Database Design

18 Mongoose schemas:

| Group | Schemas |
| --- | --- |
| Accounts | `User`, `RefreshToken`, `Address` |
| Catalog | `Category`, `Brand`, `Product`, `ProductVariant`, `ProductImage`, `Review`, `Wishlist` |
| Shopping | `Cart`, `CartItem`, `Order`, `OrderItem` |
| Promotions | `Voucher`, `UserVoucher` |
| Support | `ContactMessage`, `Question` |

```mermaid
erDiagram
    User ||--o{ Address : has
    User ||--|| Cart : owns
    User ||--o{ Order : places
    User ||--o{ UserVoucher : claims
    User ||--o{ Wishlist : saves
    User ||--o{ Review : writes
    User ||--o{ RefreshToken : has
    Category ||--o{ Product : contains
    Category ||--o{ Category : parent_id
    Brand ||--o{ Product : makes
    Product ||--o{ ProductVariant : has
    Product ||--o{ ProductImage : has
    Cart ||--o{ CartItem : has
    CartItem }o--|| ProductVariant : refs
    Order ||--o{ OrderItem : has
    Order }o--|| Address : ships_to
    Order }o--o| UserVoucher : product_voucher
    Order }o--o| UserVoucher : shipping_voucher
    Voucher ||--o{ UserVoucher : claimed_as
```

Design notes:
- **Order items are snapshots**: product name, image, SKU, configuration and price are copied at purchase time, so later edits or deletions do not change old orders.
- **Orders keep a voucher snapshot** (code and discount amount for both the product and the shipping voucher).
- **`Voucher` vs `UserVoucher`**: `Voucher` is the template created by an admin; `UserVoucher` is the copy in a user's wallet. A unique index on `(user_id, voucher_id)` lets each user claim a voucher once.
- **Soft delete for products** (`deleted`, `deletedAt`, `deletedBy`): a pre-query middleware hides deleted products by default, while old orders can still load them.
- **Order money fields**: `subtotal`, `product_discount`, `voucher_discount`, `shipping_fee`, `total_amount`.

---

## 8. Core Business Logic

### Placing an order (`POST /order/add`)
1. Check the address belongs to the user and the selected cart items belong to the user's cart.
2. Check every variant is active and in stock.
3. Compute prices **from the database**, never from the request.
4. Load and validate the product voucher and the shipping voucher (owner, status `available`, type, minimum order value).
5. Run one **MongoDB transaction**: create the order and order items, mark vouchers as used, deduct stock, remove the cart items. Any failure rolls everything back.

```
total = (subtotal - product_discount) - voucher_discount + shipping_fee
```
Shipping fee is a fixed 20,000 VND. Order code is `DH` + timestamp.

### Stock (no overselling)
Stock is deducted with one conditional update instead of read-then-write:
```
updateOne({ _id, stock: { $gte: qty } }, { $inc: { stock: -qty } })
```
If nothing was modified the item is out of stock and the transaction aborts.

### Vouchers
| Field | Meaning |
| --- | --- |
| `discount_type` | `percent` or `fixed` |
| `discount_value` | Percent (max 100) or a fixed amount |
| `max_discount` | Cap for percent vouchers (`null` = no cap) |
| `min_order_value` | Minimum order value to use the voucher |
| `voucher_type` | `product` (discounts goods) or `shipping` (discounts the shipping fee) |

Percent: `discount = base * value / 100`, capped by `max_discount`. Fixed: `discount = value`. The discount never exceeds the base amount. Claiming a voucher decrements `quantity` atomically.

### Order status
`pending → confirmed → shipping → completed`, or `cancelled`. Customers can cancel only pending orders (stock is returned). Completed and cancelled orders cannot change status any more.

---

## 9. Payment Flow (SePay)

1. The customer picks **bank transfer**; the order is created with `payment_status = pending`.
2. The frontend shows a QR code. The transfer content contains the order code `DHxxxxxxxx`.
3. SePay calls `POST /payment/sepay/webhook` with `Authorization: Apikey <SEPAY_WEBHOOK_API_KEY>`.
4. The backend checks the API key, accepts only incoming transfers, extracts the order code, checks the amount and that the SePay transaction id was not used before.
5. The order is marked `paid` with a conditional update (`payment_status != paid`), so duplicate webhooks are harmless.
6. The frontend polls `GET /order/:id` until it sees `paid`.

The backend never trusts the frontend to say an order was paid. Ignored cases (unknown order, amount too low, duplicate) still return 200 so SePay does not retry forever.

---

## 10. API Overview

Access: 🌐 public, 🔑 logged in, 👤 `user`, 🛡 `admin`. The full table is in [`backend-nest/docs/API-MAPPING.md`](backend-nest/docs/API-MAPPING.md).

| Area | Prefix | Notes |
| --- | --- | --- |
| Auth | `/auth` | `register`, `login`, `refresh-token` 🌐; `logout` 🔑 |
| Users | `/user`, `/admin` | `me`, `update/me` 🔑; user management and stats 🛡 |
| Addresses | `/address` | 👤 `all`, `my-address`, `add`, `update/:id`, `delete/:id`, `:id/default` |
| Categories | `/category`, `/admin/category` | read 🌐; create/update/delete 🛡; tree view |
| Brands | `/brand`, `/admin/brands` | 🛡 CRUD with logo upload |
| Products | `/product`, `/admin/products` | `all`, `bestseller`, `slug/:slug` 🌐; CRUD, `soft-delete`, `all/stats` 🛡 |
| Product images | `/product-image`, `/admin/products/:id/images` | 🛡 upload, set main image |
| Variants | `/product-variant`, `/admin/variants` | filtering, `top-selling`; write 🛡 |
| Cart | `/cart`, `/cart-item` | 🔑 add, update, delete, clear, summary |
| Orders | `/order`, `/admin/orders`, `/order-item` | 👤 `my-orders`, `add`, cancel; 🛡 `all`, update status |
| Vouchers | `/voucher`, `/admin/voucher` | 👤 `claim`, `my`, `apply`, `validate`; 🛡 CRUD |
| Payments | `/payment/sepay/webhook` | API key, no JWT |
| Reviews | `/review` | 🔑 only the author can edit or delete |
| Wishlist | `/wishlist` | 👤 add, remove, all; `check/:productId` is optional-auth |
| Contact | `/contact/contact-message` | 👤 send; 🛡 manage |
| Questions | `/question` | 🔑 ask; `approved` 🌐; 🛡 reply, hide, delete |
| Dashboard | `/admin/dashboard`, `revenue-chart`, `orders-chart`, `order-statistic`, `latest-products`, `top-products` | 🛡 |

---

## 11. Frontend Architecture

- **Routing** (React Router 7, `App.jsx`): public pages under `MainLayout` (home, product, cart, vouchers, contact, login, register), protected pages (account, orders, wishlist, addresses, checkout) behind `ProtectRoute`, and admin pages under `AdminLayout` with role `admin`.
- **State**: React hooks per component, no global state library. Auth data lives in `localStorage`.
- **API**: `axiosInstance` adds the Bearer token, refreshes it on 401/403 and redirects to `/403` if refreshing fails. All requests use `import.meta.env.VITE_APP_URL` as the base URL.
- **Pages**: `Home` (filters, pagination), `Product` (variants, wishlist), `Cart`, `Checkout` (address, vouchers, payment method), `Payment` (QR and polling), admin `Dashboard` and management screens.

---

## 12. Environment Variables

### Backend (`backend-nest/.env`, copy from `.env.example`)

| Variable | Description |
| --- | --- |
| `PORT` | Server port. **Set it to match the frontend** (the code falls back to 3000 when unset) |
| `MONGO_URL` | MongoDB connection string |
| `ACCESS_TOKEN_SECRET`, `REFRESH_TOKEN_SECRET` | JWT secrets |
| `ACCESS_TOKEN_EXPIRES_IN`, `REFRESH_TOKEN_EXPIRES_IN` | Defaults `8h` / `3d` |
| `SEPAY_WEBHOOK_API_KEY` | Key SePay sends in `Authorization: Apikey <key>` |
| `PUBLIC_DIR` | Folder of uploaded images, relative to `backend-nest/` |
| `FRONTEND_URL` | Allowed CORS origins, comma separated. Empty allows every origin |
| `DNS_SERVERS` | DNS used to resolve MongoDB Atlas. Empty = 8.8.8.8 and 1.1.1.1, `system` = OS DNS |

### Frontend (`frontend/.env`)

```
VITE_APP_URL=http://localhost:3001
```

---

## 13. Getting Started

**Requirements:** Node.js, and a MongoDB **replica set** (MongoDB Atlas has this by default). Order placement, cancellation, status changes and main-image changes use transactions, which need a replica set.

```bash
# 1. Backend
cd backend-nest
npm install
cp .env.example .env        # fill in MONGO_URL and the JWT secrets, set PORT=3001
npm run start:dev           # development, auto reload
# production: npm run build && npm run start:prod

# 2. Frontend
cd frontend
npm install
# frontend/.env -> VITE_APP_URL=http://localhost:3001
npm run dev
```

Local MongoDB as a replica set:
```bash
docker run -d -p 27017:27017 mongo:7 --replSet rs0
docker exec <container> mongosh --eval "rs.initiate()"
# MONGO_URL=mongodb://127.0.0.1:27017/pcstore?replicaSet=rs0
```

### Troubleshooting
- **`querySrv ENOTFOUND _mongodb._tcp...`**: your network cannot resolve the SRV record used by `mongodb+srv://`. `dns.config.ts` already forces public DNS; if it still fails, set Windows DNS to 8.8.8.8 / 1.1.1.1 and run `ipconfig /flushdns`.
- **Frontend calls the API but the backend shows no logs**: the port in `frontend/.env` does not match the backend port.
- **Every request is logged** as `[HTTP] METHOD url status time`; 4xx errors are logged as warnings with their message.

---

## 14. Deployment

| Part | Platform | Notes |
| --- | --- | --- |
| Frontend | Vercel | `frontend/vercel.json` rewrites all routes to `index.html` for the SPA |
| Backend | Render | Reads `PORT` from the environment; set `FRONTEND_URL` to the Vercel URL |
| Database | MongoDB Atlas | Provides the replica set that transactions need |

The free Render instance sleeps when idle, so the first request after a pause can take about a minute.

---

## 15. Notes

- Uploaded images are served as static files from `PUBLIC_DIR`. On hosts with a temporary filesystem, uploaded images can disappear after a redeploy; consider object storage such as Cloudinary or S3 for production.
- Product reviews are implemented in the API; the product page has no dedicated review UI yet.
- A more detailed review of the codebase, with strengths and known risks, is in [`README-REVIEW.md`](README-REVIEW.md).
