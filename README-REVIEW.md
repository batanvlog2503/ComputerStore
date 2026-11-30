# PC Store – Review chi tiết dự án

> Tài liệu review được viết dựa trên việc đọc mã nguồn trong repo (`backend-nest/`, `frontend/`, các README hiện có).
> Những chỗ **chưa kiểm tra** được ghi rõ là "chưa kiểm tra" để không nhầm với kết luận chắc chắn.
> File `README.md` gốc mô tả backend Express cũ, file này tập trung vào **backend NestJS** (`backend-nest`) và cách nó khớp với frontend.

---

## 1. Tổng quan

**PC Store** là web thương mại điện tử bán laptop và linh kiện máy tính.

| Hạng mục | Mô tả |
|---|---|
| Loại ứng dụng | Full-stack e-commerce (SPA + REST API + MongoDB) |
| Điểm đặc thù | Mỗi sản phẩm có nhiều **biến thể cấu hình** (CPU, RAM, ổ cứng, GPU, màn hình), mỗi biến thể có giá, giá khuyến mãi và tồn kho riêng |
| Người dùng | `user` (khách hàng) và `admin` |
| Thanh toán | COD và chuyển khoản qua **SePay** (QR + webhook) |
| Deploy | FE: Vercel, BE: Render, DB: MongoDB Atlas |

Repo là monorepo, gồm 3 phần:

```
PCStore-nestjs/
├── frontend/       # React 19 + Vite 8 (SPA)
├── backend/        # Backend Express CŨ (giữ lại để đối chiếu / chạy song song)
├── backend-nest/   # Backend NestJS MỚI, thay thế backend cũ
├── docs/screenshots
└── README.md       # README của bản Express
```

Điểm quan trọng nhất của repo: **`backend-nest` viết lại backend Express nhưng giữ nguyên API contract** (URL, body, key trong response). Nhờ vậy FE không phải sửa code, chỉ đổi `VITE_APP_URL`. Hai backend dùng chung database và thư mục ảnh.

---

## 2. Tech stack

### Backend (`backend-nest`)
| Công nghệ | Vai trò |
|---|---|
| NestJS 12 (ESM) | Framework: module, DI, guard, pipe, filter |
| Mongoose 9 + `@nestjs/mongoose` | ODM, schema bằng decorator |
| `@nestjs/jwt`, `passport-jwt` | Xác thực JWT |
| bcrypt | Băm mật khẩu |
| class-validator + class-transformer | Validate DTO |
| multer | Upload ảnh sản phẩm, logo thương hiệu |
| slugify | Sinh slug |
| oxlint, prettier | Lint, format |

### Frontend
React 19, Vite 8, React Router DOM 7, Axios (có interceptor refresh token), Sass, React Icons.

---

## 3. Kiến trúc backend

### 3.1 Cây thư mục `backend-nest/src`

```
src/
├── main.ts                 # bootstrap: pipe, filter, CORS, static ảnh, log request
├── app.module.ts           # ConfigModule, MongooseModule, 17 module nghiệp vụ
├── dns.config.ts           # ép Node dùng DNS 8.8.8.8/1.1.1.1 để tra mongodb+srv
├── common/                 # ApiResponse, upload (multer), utils, validators
├── decorators/             # @Roles(), @CurrentUser()
├── guard/                  # JwtAuthGuard, OptionalJwtAuthGuard, RolesGuard
├── strategy/               # JwtStrategy
├── pipes/                  # ValidationPipe tuỳ biến, ParseObjectIdPipe
├── exceptions/             # AllExceptionsFilter
├── schemas/                # 18 schema Mongoose + index.ts (MODELS)
└── modules/<tên>/          # controller, service, module, dto/, enums/
```

### 3.2 Vòng đời một request

```
Request
  → Middleware log (main.ts)           ghi "METHOD url status ms" khi xong
  → JwtAuthGuard                        có token hợp lệ không? gắn req.user
  → RolesGuard                          đọc metadata @Roles, so với req.user.role
  → ValidationPipe / ParseObjectIdPipe  kiểm tra body theo DTO, kiểm tra :id
  → Interceptor (multer)                nếu có upload file
  → Controller → Service → Mongoose Model
  → ApiResponse.ok(...)                 { success: true, message, ...data }
Có lỗi ở bất kỳ bước nào → AllExceptionsFilter → { success: false, message, errors? }
```

### 3.3 Các thành phần dùng chung

| Thành phần | Công dụng |
|---|---|
| `MODELS` (`schemas/index.ts`) | Gom `{ name, schema }` của mọi model để module chỉ cần `MongooseModule.forFeature([MODELS.Order, ...])` |
| `@Roles(...)` + `RolesGuard` | `@Roles` chỉ gắn nhãn; `RolesGuard` đọc nhãn và chặn. Route không có `@Roles` thì chỉ cần đăng nhập |
| `JwtAuthGuard` → `JwtStrategy` | Verify token, **đọc lại user từ DB** (không lộ password, user bị khoá bị chặn ngay) rồi gán `req.user` |
| `OptionalJwtAuthGuard` | Không bắt buộc đăng nhập (dùng cho `/wishlist/check/:productId`) |
| `@CurrentUser()` | Param decorator lấy `req.user` |
| `ParseObjectIdPipe` | Chặn sớm `:id` sai định dạng ObjectId, trả 400 |
| `AllExceptionsFilter` | Một nơi duy nhất định dạng lỗi; đổi `CastError`, `ValidationError`, lỗi trùng key sang 400; log 5xx (`error`) và 4xx (`warn`) |
| `ApiResponse` | Chuẩn hoá response để giữ key giống backend cũ |

### 3.4 Quy ước đáng chú ý
- **ESM bắt buộc đuôi `.js`** khi import tương đối (`'./x.js'`), dùng `import type` cho type của mongoose.
- **Lỗi nghiệp vụ trả 400, không phải 401/403.** Lý do: `axiosInstance` của FE gặp 401/403 sẽ tự refresh token rồi đẩy sang `/403`.
- Tên model trong `MODELS` phải trùng tên cũ (`'User'`, `'ProductVariant'`...) vì `ref`/`populate` tra theo tên.

---

## 4. Mô hình dữ liệu (18 schema)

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

Các schema còn lại: `ContactMessage`, `Question`.

### Những điểm thiết kế hay
- **Snapshot trong `OrderItem`**: lưu tên sản phẩm, ảnh, SKU, cấu hình, giá tại thời điểm mua. Đổi giá hoặc xoá sản phẩm sau này không làm sai đơn cũ.
- **Snapshot voucher trong `Order`**: lưu `product_voucher_code`, `*_voucher_discount` nên sửa/xoá voucher không ảnh hưởng đơn cũ.
- **Tách `Voucher` và `UserVoucher`**: `Voucher` là mẫu do admin tạo; `UserVoucher` là "ví" của từng user, có unique index `(user_id, voucher_id)` nên mỗi user nhận một voucher đúng một lần.
- **Soft delete cho `Product`** (`deleted`, `deletedAt`, `deletedBy`) kèm pre-query middleware tự thêm `deleted != true`. Các chỗ cần xem sản phẩm đã xoá (ví dụ hiển thị đơn cũ) chỉ định điều kiện `deleted` riêng.
- **Phân loại tiền trong `Order`**: `subtotal`, `product_discount`, `voucher_discount`, `shipping_fee`, `total_amount` tách riêng, dễ đối soát.

---

## 5. Các luồng nghiệp vụ chính

### 5.1 Xác thực (`auth`)
1. **Đăng ký**: kiểm tra trùng email → bcrypt (cost 10) → tạo user → tạo sẵn giỏ hàng.
2. **Đăng nhập**: trả `accessToken` (8h) + `refreshToken` (3d) trong body; FE lưu localStorage. Đăng nhập mới **xoá mọi refresh token cũ** (mỗi user một phiên).
3. **Refresh**: refresh token phải có trong DB, verify chữ ký, xoá token cũ, cấp cặp mới (**rotation**, mỗi token dùng một lần; `jti` ngẫu nhiên để hai token ký cùng giây không trùng nhau).
4. **Logout**: xoá refresh token khỏi DB.

### 5.2 Đặt hàng (`orders.createOrder`) – phần đáng giá nhất của backend
1. Kiểm tra địa chỉ thuộc user, giỏ hàng, các cart item thuộc đúng giỏ.
2. Kiểm tra biến thể còn bán và đủ tồn kho.
3. **Tính tiền từ giá trong DB**, không tin dữ liệu FE gửi lên.
4. Nạp và kiểm tra voucher sản phẩm + voucher vận chuyển (đúng chủ, còn `AVAILABLE`, đúng loại, đủ `min_order_value`).
5. **Transaction**: tạo `Order` + `OrderItem` (snapshot) → đánh dấu voucher `USED` (điều kiện `status = available`) → trừ kho **nguyên tử** bằng `updateOne({ stock: { $gte: qty } }, { $inc: { stock: -qty } })` → xoá cart item. Lỗi ở đâu cũng rollback toàn bộ.

Công thức: `total = (subtotal − product_discount) − voucher_discount + shipping_fee`, phí ship cố định 20.000đ, mã đơn `DH + Date.now()`.

### 5.3 Voucher
- `discount_type = percent`: `giảm = base × discount_value / 100`, bị chặn bởi `max_discount`.
- `discount_type = fixed`: `giảm = discount_value`.
- Không bao giờ giảm quá `base`. Đơn nhỏ hơn `min_order_value` thì từ chối.
- Claim voucher trừ `quantity` nguyên tử; nếu tạo `UserVoucher` lỗi thì hoàn lại lượt.

### 5.4 Thanh toán chuyển khoản SePay
1. FE hiện QR, nội dung chuyển khoản chứa mã đơn `DHxxxx`.
2. SePay gọi `POST /payment/sepay/webhook` với header `Authorization: Apikey <key>`.
3. Server kiểm tra API key → chỉ nhận giao dịch `in` → tách mã đơn bằng regex → kiểm tra số tiền → kiểm tra `sepay_transaction_id` chưa dùng.
4. `updateOne` có điều kiện `payment_status != paid` nên SePay gửi trùng cũng chỉ ghi một lần (idempotent). Các trường hợp bỏ qua đều trả 200 để SePay không gửi lại mãi.
5. FE poll `GET /order/:id` mỗi 3 giây (cửa sổ thanh toán 15 phút) để thấy `paid`.

### 5.5 Sản phẩm
- Tạo sản phẩm kèm ảnh + biến thể trong một request, lỗi thì rollback và xoá file đã upload.
- Bộ lọc trang chủ (giá, CPU, RAM, ổ cứng, GPU, màn hình...) dùng `aggregate`, regex được escape để tránh ReDoS/injection.
- Đổi ảnh chính chạy trong transaction và đồng bộ `Product.image_url`.

---

## 6. Bản đồ API (rút gọn)

Quyền: 🌐 công khai · 🔑 cần đăng nhập · 👤 role `user` · 🛡 role `admin`.
Bảng đối chiếu đầy đủ nằm ở `backend-nest/docs/API-MAPPING.md`.

| Nhóm | Prefix | Ghi chú |
|---|---|---|
| Auth | `/auth` | `register`, `login`, `refresh-token` 🌐; `logout` 🔑 |
| User | `/user` (`me`, `update/me`), `/admin` (`all-users`, `users/stats`, `add/users`, `users/:id/status`) | admin quản lý user, đổi trạng thái active/inactive/blocked |
| Address | `/address` 👤 | `all`, `my-address`, `add`, `update/:id`, `delete/:id`, `:id/default` |
| Category | `/category`, `/admin/category...` | đọc 🌐; thêm/sửa/xoá 🛡; có API dạng cây |
| Brand | `/brand/admin/*`, `/admin/brands` | upload logo 🛡 |
| Product | `/product`, `/admin/products` | `all`, `bestseller`, `slug/:slug` 🌐; CRUD, `soft-delete`, `all/stats` 🛡 |
| Product image | `/product-image`, `/admin/products/:id/images` 🛡 | đổi ảnh chính |
| Variant | `/product-variant`, `/admin/variants` | lọc nâng cao, `top-selling` |
| Cart | `/cart`, `/cart-item` 🔑 | cart item: `add`, `update/:id`, `delete/:id`, `clear/:cartId`, `summary/:cartId` |
| Order | `/order`, `/admin/orders`, `/order-item` | user: `my-orders`, `add`, `cancel`; admin: `all`, đổi trạng thái, cập nhật thanh toán |
| Voucher | `/voucher`, `/admin/voucher` | `claim`, `my`, `apply`, `validate`, `claimed-ids` 👤; admin CRUD 🛡 |
| Payment | `/payment/sepay/webhook` | xác thực bằng API key, không dùng JWT |
| Review | `/review` 🔑 | chỉ chủ review được sửa/xoá |
| Wishlist | `/wishlist` | `check/:productId` dùng guard tuỳ chọn |
| Contact | `/contact/contact-message` | user gửi, admin xử lý |
| Question | `/question` | khách hỏi, admin trả lời/ẩn/xoá |
| Dashboard | `/admin/dashboard`, `revenue-chart`, `orders-chart`, `order-statistic`, `latest-products`, `top-products` 🛡 | aggregate |

Nhiều route có **alias** (ví dụ `PATCH :id/cancel` và `cancel/:id`) để tương thích đường dẫn cũ của FE.

---

## 7. Frontend

- **Routing** (`App.jsx`, React Router 7):
  - Trang công khai: `/`, `/home/voucher`, `/home/contact`, `/product/:id`, `/cart`, `/order/payment`, `/order-success/:orderId`, `/login`, `/register`.
  - Trang cần đăng nhập (bọc bởi `ProtectRoute`): `/account` (thông tin, đơn hàng, wishlist, địa chỉ, lịch sử), `/checkout`.
  - Khu admin dùng `AdminLayout`: dashboard, user, đơn hàng, sản phẩm (thêm/sửa/thêm linh kiện), danh mục, thương hiệu, voucher, hỏi đáp.
  - Có các trang lỗi riêng (401, 403, 404, 500, mất mạng, bảo trì, hết phiên).
- **API**: dùng `import.meta.env.VITE_APP_URL` làm base URL; `axiosInstance` tự gắn token và tự refresh khi 401/403.
- **Trạng thái**: token lưu `localStorage`.
- Ảnh được phục vụ từ backend (`${VITE_APP_URL}${image_url}`).

---

## 8. Chạy dự án

```bash
# Backend
cd backend-nest
npm install
cp .env.example .env        # điền MONGO_URL và 2 secret JWT
npm run start:dev

# Frontend
cd frontend
npm install
# frontend/.env: VITE_APP_URL=http://localhost:<port backend>
npm run dev
```

Biến môi trường chính: `PORT`, `MONGO_URL`, `ACCESS_TOKEN_SECRET`, `REFRESH_TOKEN_SECRET`, `ACCESS_TOKEN_EXPIRES_IN`, `REFRESH_TOKEN_EXPIRES_IN`, `SEPAY_WEBHOOK_API_KEY`, `PUBLIC_DIR`, `FRONTEND_URL`, `DNS_SERVERS`.

**Lưu ý quan trọng**
- Transaction cần **MongoDB replica set** (Atlas có sẵn; Mongo local phải chạy dạng replica set).
- Lỗi `querySrv ENOTFOUND` khi dùng `mongodb+srv://`: `dns.config.ts` đã ép DNS công cộng; nếu vẫn lỗi hãy đổi DNS của Windows sang 8.8.8.8.
- Port: `.env.example` và `backend-nest/README.md` ghi mặc định **3001**, nhưng `main.ts` dùng `PORT ?? SERVER_PORT ?? 3000`. Nếu không đặt `PORT` thì server chạy ở **3000**, trong khi `frontend/.env` đang trỏ `localhost:3001`. Đây là nguyên nhân dễ gặp khiến FE gọi API mà backend không có log.

---

## 9. Đánh giá

### 9.1 Điểm mạnh
1. **Tính đúng đắn của dữ liệu**: trừ kho nguyên tử có điều kiện, transaction cho đặt hàng/huỷ đơn, snapshot giá và voucher.
2. **Thanh toán an toàn**: không tin FE, chỉ tin webhook đã xác thực; idempotent khi SePay gửi trùng.
3. **Phân quyền rõ ràng**: guard + `@Roles`; kiểm tra quyền sở hữu (đơn, địa chỉ, giỏ, review); không trả `password`.
4. **Refresh token xoay vòng**, lưu DB nên thu hồi được; `JwtStrategy` đọc lại user nên khoá tài khoản có hiệu lực ngay.
5. **Backward compatible**: giữ contract với FE, có alias route, chạy song song với backend cũ.
6. **Cấu trúc code nhất quán**: mỗi module có controller/service/dto/schema; lỗi tập trung ở một filter; comment tiếng Việt giải thích lý do thiết kế.
7. Xử lý các vấn đề thực tế: escape regex, dọn file upload khi lỗi, DNS fix cho Atlas.

### 9.2 Vấn đề và rủi ro (đã đối chiếu với code)

| # | Mức | Vấn đề | Chi tiết |
|---|---|---|---|
| 1 | Trung bình | Lộ thông tin tài khoản khi đăng nhập | `login` trả `"User doesn't exists"` và `"Invalid Password"` riêng biệt, cho phép dò email nào đã đăng ký. Nên dùng một thông báo chung |
| 2 | Trung bình | Không giới hạn tần suất | `package.json` không có `@nestjs/throttler` hay `helmet`. `/auth/login` dễ bị dò mật khẩu hàng loạt |
| 3 | Trung bình | Token lưu `localStorage` | Dễ bị đánh cắp nếu có XSS. Cân nhắc cookie `httpOnly` cho refresh token |
| 4 | Trung bình | CORS mặc định mở | Không đặt `FRONTEND_URL` thì `origin: true` (cho mọi origin). Production phải đặt biến này |
| 5 | Trung bình | Tồn kho bị giữ khi đơn bank chưa trả | Kho bị trừ ngay lúc tạo đơn. Mình **chưa kiểm tra** có job tự huỷ đơn chuyển khoản quá hạn 15 phút để hoàn kho hay không; nếu chưa có, đơn bỏ dở sẽ giữ hàng mãi |
| 6 | Thấp | Mã đơn `DH${Date.now()}` | Hai đơn cùng mili-giây sẽ đụng unique index `order_code`, người dùng nhận lỗi "Dữ liệu đã tồn tại". Nên thêm phần ngẫu nhiên hoặc bộ đếm |
| 7 | Thấp | So sánh API key webhook bằng `!==` | Không an toàn trước timing attack; nên dùng `crypto.timingSafeEqual` |
| 8 | Thấp | Webhook chấp nhận trả dư | `transferAmount < total_amount` mới từ chối; trả dư vẫn ghi `paid` và không có hoàn tiền/ghi chú chênh lệch |
| 9 | Thấp | `findByEmail` nhận `undefined` | `email?.toLowerCase()` cho `undefined` thì filter thành `{ email: undefined }`; chưa kiểm tra Mongoose xử lý thế nào ở phiên bản này. Nên chặn khi `email` rỗng |
| 10 | Thấp | `isValidObjectId` lỏng | `ParseObjectIdPipe` dùng `isValidObjectId` của Mongoose, chuỗi 12 ký tự bất kỳ có thể lọt qua. Nên kiểm tra thêm `/^[a-f\d]{24}$/i` |
| 11 | Thấp | Hai kiểu "đã xoá" cho sản phẩm | Vừa có cờ `deleted`, vừa có filter `status: { $ne: 'deleted' }` ở `products.service.ts`. Nên thống nhất một cách |
| 12 | Thấp | Mỗi request thêm một truy vấn DB | `JwtStrategy.validate` đọc user từ DB. Đổi lại được tính an toàn; nếu cần tối ưu có thể cache ngắn |
| 13 | Thấp | Chưa có test | `package.json` không có script test, dù đã cài `@nestjs/testing`. Luồng đặt hàng, voucher, webhook rất nên có test tự động |
| 14 | Thấp | Phụ thuộc thư mục `../backend/src/public` | Mặc định ảnh nằm trong backend cũ. Khi bỏ backend Express phải chuyển ảnh sang nơi khác hoặc dùng object storage (Render có filesystem tạm, ảnh upload có thể mất sau mỗi lần deploy) |
| 15 | Thấp | Tài liệu lệch | Port mặc định ghi 3001 nhưng code là 3000 (xem mục 8) |

### 9.3 Gợi ý ưu tiên cải thiện
1. Thêm `@nestjs/throttler` cho `/auth/*` và `helmet`.
2. Thống nhất thông báo lỗi đăng nhập.
3. Làm rõ vòng đời đơn chuyển khoản: job tự huỷ và hoàn kho khi quá hạn.
4. Sinh mã đơn an toàn hơn và so sánh API key bằng `timingSafeEqual`.
5. Viết test cho `createOrder`, `calculateDiscount`, `handleWebhook`.
6. Đưa ảnh lên lưu trữ bền vững (S3, Cloudinary...) trước khi bỏ backend cũ.
7. Thống nhất port mặc định giữa code, `.env.example` và README.

---

## 10. Tóm tắt

Đây là một dự án e-commerce hoàn chỉnh và có chất lượng tốt so với mặt bằng dự án học tập: nghiệp vụ khó (tồn kho, voucher hai loại, thanh toán webhook) được xử lý đúng hướng bằng transaction và thao tác nguyên tử, phân quyền rõ, code tổ chức nhất quán. Các điểm cần làm tiếp chủ yếu nằm ở **hardening trước khi production** (rate limit, CORS, thông báo lỗi đăng nhập), **vòng đời đơn chuyển khoản**, **lưu trữ ảnh bền vững** và **test tự động**.
