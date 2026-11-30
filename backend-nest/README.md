# PCStore – Backend NestJS

Backend mới viết lại bằng **NestJS 12 + Mongoose** để thay thế backend Express trong `../backend`,
**không phải sửa code FE**. URL, body và key trong response giữ nguyên.
Cấu trúc và quy ước code theo dự án học tập KickOff Store.

Backend Express cũ và FE **không bị sửa gì**. Cả hai backend có thể chạy song song trên cùng database.

- Bảng đối chiếu toàn bộ endpoint: [`docs/API-MAPPING.md`](docs/API-MAPPING.md)

---

## 1. Chạy dự án

```bash
cd backend-nest
npm install
cp .env.example .env      # điền MONGO_URL và 2 secret JWT
npm run start:dev         # dev, tự reload
npm run build && npm run start:prod   # production (node dist/main)
```

| Biến | Ý nghĩa |
|---|---|
| `PORT` | cổng server, mặc định 3001 (Express cũ chạy 3000) |
| `MONGO_URL` | **cùng** database với backend cũ |
| `ACCESS_TOKEN_SECRET`, `REFRESH_TOKEN_SECRET` | dùng lại secret cũ thì token đang đăng nhập vẫn hợp lệ |
| `ACCESS_TOKEN_EXPIRES_IN`, `REFRESH_TOKEN_EXPIRES_IN` | mặc định 8h / 3d như cũ |
| `SEPAY_WEBHOOK_API_KEY` | key SePay gửi trong header `Authorization: Apikey <key>` |
| `PUBLIC_DIR` | thư mục ảnh; mặc định `../backend/src/public` để dùng chung ảnh với backend cũ |
| `FRONTEND_URL` | origin cho CORS, phân tách bằng dấu phẩy; bỏ trống = cho phép tất cả |

> **Lưu ý:** đặt hàng, huỷ đơn, đổi trạng thái đơn và đổi ảnh chính dùng **MongoDB transaction**.
> Transaction cần replica set. MongoDB Atlas có sẵn replica set. Nếu chạy Mongo local, chạy dạng replica set:
> `docker run -d -p 27017:27017 mongo:7 --replSet rs0` rồi `docker exec <id> mongosh --eval "rs.initiate()"`,
> và dùng `MONGO_URL=mongodb://127.0.0.1:27017/pcstore?replicaSet=rs0`.

### Lỗi `querySrv ENOTFOUND _mongodb._tcp...mongodb.net`

Mạng/router không tra được bản ghi SRV mà `mongodb+srv://` cần. `src/dns.config.ts` đã ép Node dùng DNS 8.8.8.8 và 1.1.1.1
(đổi bằng `DNS_SERVERS` trong `.env`). Nếu vẫn lỗi: đổi DNS của Windows sang 8.8.8.8 / 1.1.1.1
(Settings → Network & Internet → Wi-Fi/Ethernet → DNS server assignment → Manual), rồi chạy `ipconfig /flushdns`.

## 2. Trỏ FE React sang backend mới (không sửa code)

FE gọi API qua biến `import.meta.env.VITE_APP_URL`, nên chỉ cần đổi biến môi trường:

1. Mở `frontend/.env` (hoặc Environment Variables trên Vercel/Netlify).
2. Đổi `VITE_APP_URL=http://localhost:3001` (hoặc URL deploy của backend-nest).
3. Khởi động lại `npm run dev` (Vite chỉ đọc `.env` khi khởi động). Nếu deploy thì redeploy FE.

Muốn quay lại Express thì đổi `VITE_APP_URL` về URL cũ. Hai backend dùng chung DB và thư mục ảnh nên dữ liệu không lệch.

---

## 3. Kiến trúc: Express → NestJS

| Express (backend cũ) | NestJS (backend mới) |
|---|---|
| `routes/*.route.js` | `modules/<tên>/<tên>.controller.ts` (decorator `@Get`, `@Post`…) |
| `controllers/*.controller.js` | controller chỉ nhận request và gọi service |
| `services/*.service.js` + `repositories/*` | `<tên>.service.ts`, inject `Model` bằng `@InjectModel` |
| `models/*.model.js` | `schemas/*.schema.ts` (`@Schema`, `@Prop`) |
| middleware `authenticate` | `guard/jwt-auth.guard.ts` + `strategy/jwt.strategy.ts` (passport-jwt) |
| middleware `authorize('admin')` | `@Roles(Role.ADMIN)` + `guard/role.guard.ts` |
| `express-validator` | DTO (class-validator) + `pipes/validation.pipe.ts` |
| `errorHandler` middleware | `exceptions/http-exception.filter.ts` (`AllExceptionsFilter`) |
| `multer` middleware | `FileInterceptor` / `FilesInterceptor` + `common/upload/image-upload.options.ts` |
| `res.json({success, ...})` | `ApiResponse.ok(payload, message)` trong `common/api-response.ts` |
| `require` / `module.exports` | ESM: `import ... from './x.js'` (bắt buộc đuôi `.js`) |

### Cây thư mục

```
src/
├── main.ts                 # tạo app, gắn ValidationPipe + ExceptionFilter toàn cục, CORS, static ảnh
├── app.module.ts           # module gốc: ConfigModule, MongooseModule, import 17 module
├── common/
│   ├── api-response.ts     # chuẩn hoá response { success, message, ...data }
│   ├── upload/             # cấu hình multer: thư mục, tên file, lọc ảnh
│   ├── utils/              # slug, regex an toàn, phân trang, xoá file, nhận diện lỗi trùng key
│   └── validators/         # @IsNumeric: nhận cả số và chuỗi số (form-data gửi chuỗi)
├── decorators/             # @Roles(), @CurrentUser()
├── guard/                  # JwtAuthGuard, OptionalJwtAuthGuard, RolesGuard
├── strategy/               # JwtStrategy: giải mã token, nạp user từ DB
├── pipes/                  # ValidationPipe tuỳ biến, ParseObjectIdPipe
├── exceptions/             # AllExceptionsFilter
├── enums/
├── schemas/                # 18 schema Mongoose, index.ts export MODELS
└── modules/<tên>/          # controller, service, module, dto/, enums/
```

### Vòng đời một request

```
Request
  → Guard (JwtAuthGuard: có token hợp lệ không? RolesGuard: đúng role không?)
  → Pipe (ValidationPipe kiểm tra body theo DTO; ParseObjectIdPipe kiểm tra :id)
  → Interceptor (multer xử lý file upload, nếu có)
  → Controller (lấy param/body/user rồi gọi service)
  → Service (logic nghiệp vụ + Mongoose Model)
  → Controller trả ApiResponse.ok(...)  →  Response JSON
Có lỗi ở bất kỳ bước nào → throw HttpException → AllExceptionsFilter → { success: false, message, errors? }
```

### Định dạng response

- Thành công: `{ "success": true, "message": "...", "<key>": data }`. Key (`user`, `products`, `order`…) giống hệt backend cũ để FE đọc được.
- Lỗi: `{ "success": false, "message": "...", "errors"?: { field: "..." } }`.
- `AllExceptionsFilter` đổi lỗi Mongo sang 400: `CastError` (id sai), `ValidationError`, trùng key `11000`.
- Lỗi nghiệp vụ trả **400 chứ không phải 401/403**. Lý do: `axiosInstance` của FE gặp 401/403 sẽ tự gọi refresh token rồi chuyển sang `/403`.

---

## 4. Giải thích từng module

| Module | Làm gì | Điểm đáng chú ý |
|---|---|---|
| **auth** | đăng ký, đăng nhập, refresh token, đăng xuất | bcrypt hash password; access 8h + refresh 3d; refresh token lưu DB và **xoay vòng** (dùng 1 lần, có `jti` ngẫu nhiên); đăng ký xong tạo luôn giỏ hàng; tài khoản bị khoá trả 400 |
| **users** | xem/sửa hồ sơ, admin quản lý user và thống kê | không bao giờ trả `password`; 2 controller: `/user` và `/admin` |
| **addresses** | sổ địa chỉ | mọi truy vấn lọc theo user đang đăng nhập; tối đa 5 địa chỉ; một địa chỉ mặc định |
| **categories** | danh mục nhiều cấp | dựng cây từ `parent_id`; tạo slug duy nhất; không xoá được danh mục còn con hoặc còn sản phẩm |
| **brands** | thương hiệu + upload logo | xoá logo cũ khi đổi logo |
| **products** | CRUD sản phẩm, lọc, phân trang, bestseller | tạo sản phẩm kèm ảnh + biến thể trong 1 request, lỗi thì tự rollback và xoá file; **soft delete** bằng pre-query middleware trong schema |
| **product-images** | ảnh sản phẩm | đổi ảnh chính chạy trong transaction và đồng bộ `Product.image_url` |
| **product-variants** | biến thể (SKU, cấu hình, giá, tồn kho) | bộ lọc trang chủ bằng aggregate (giá, CPU, RAM, GPU…); regex được escape để tránh ReDoS/injection |
| **carts** | giỏ hàng + item | 1 user 1 giỏ, chưa có thì tự tạo; kiểm tra tồn kho và quyền sở hữu giỏ |
| **orders** | đặt hàng, huỷ, đổi trạng thái | **transaction**: snapshot giá vào order item, trừ kho nguyên tử (`updateOne` có điều kiện `stock >= qty`), dùng voucher, xoá item khỏi giỏ; huỷ thì hoàn kho; đơn completed/cancelled không đổi được nữa |
| **vouchers** | voucher sản phẩm/phí ship, lưu voucher, áp dụng | claim nguyên tử (không vượt `usage_limit`); `voucher-discount.util.ts` tính giảm giá theo %/số tiền, có trần |
| **payments** | webhook SePay | kiểm tra API key, mã đơn, số tiền; `sepay_transaction_id` duy nhất nên SePay gửi lại cũng không cộng 2 lần (idempotent) |
| **reviews** | đánh giá sản phẩm | `user_id` lấy từ token; chỉ chủ review được sửa/xoá; tính lại `rating_avg` |
| **wishlists** | yêu thích | `/check` dùng `OptionalJwtAuthGuard`: không có token thì trả `false` |
| **contact-messages** | form liên hệ | user gửi, admin xem/xử lý |
| **questions** | hỏi đáp | admin trả lời/ẩn; khách xem câu đã duyệt |
| **dashboard** | thống kê admin | aggregate doanh thu theo ngày/tháng, đơn theo trạng thái, top sản phẩm |

---

## 5. Khác biệt so với backend Express (cố ý)

Contract giữ nguyên. Các thay đổi dưới đây là sửa lỗi bảo mật hoặc bug, FE không bị ảnh hưởng:

**Bảo mật / phân quyền**
- Không trả `password` ở login, `/user/me`, danh sách user và `cart.user_id`.
- `/address/all` chỉ trả địa chỉ của chính user.
- Sửa/xoá category, brand chỉ admin được làm (trước đây public hoặc role user cũng được).
- Quản lý giỏ hàng, contact message, danh sách đơn, sửa/xoá đơn chỉ dành cho admin.
- User **không** tự đánh dấu đơn "đã thanh toán" hay tự đổi trạng thái đơn được nữa. Đơn chỉ thành paid qua webhook SePay hoặc do admin.
- Kiểm tra quyền sở hữu khi xem đơn, sửa item giỏ, sửa review, dùng địa chỉ khi đặt hàng.
- Input tìm kiếm được escape trước khi đưa vào regex.

**Sửa bug**
- Refresh token xoay vòng chạy đúng (bản cũ có thể sinh token trùng).
- Các route luôn 404/500 ở bản cũ đã chạy được: `PUT /product/update/:id`, `PUT/DELETE /product-image/...`, `DELETE /product-variant/delete/:id`, `GET /wishlist/check/:id`.
- `GET /product-variant/all/id` trả mảng `variants` thay vì object `{0:…,1:…}`.
- Sản phẩm đã xoá mềm không còn hiện trong aggregate (bestseller, bộ lọc, dashboard).
- `rating_avg` được tính lại khi thêm/sửa/xoá review; dashboard đếm `newReviews` thật.
- Lỗi nghiệp vụ trả 400 thay vì 500.
- Giỏ hàng tự tạo nếu user chưa có.

**Route mới** (FE có gọi nhưng backend cũ thiếu): `GET /admin/categories`, `GET /admin/brands`, `POST /admin/products/:productId/variants`.

**Khác nhỏ**: `/user/me` không còn `iat`/`exp` (đọc user từ DB thay vì từ token); populate thêm `username`, `phone`.

---

## 6. Ý chính khi đi phỏng vấn

- **Vì sao NestJS?** Có sẵn kiến trúc module, Dependency Injection, decorator. Code chia rõ controller/service, dễ test và mở rộng hơn Express tự do.
- **DI**: service khai báo trong `providers` của module; Nest tự tạo instance và inject qua constructor (`constructor(@InjectModel(Product.name) private productModel: Model<Product>)`).
- **Guard vs Middleware**: guard biết handler nào sắp chạy (đọc metadata `@Roles` qua `Reflector`), middleware thì không.
- **Pipe**: biến đổi/kiểm tra dữ liệu đầu vào trước controller (ValidationPipe, ParseObjectIdPipe).
- **Exception Filter**: một nơi duy nhất định dạng lỗi, service chỉ cần `throw new BadRequestException(...)`.
- **Race condition tồn kho**: không đọc rồi ghi. Dùng một lệnh `updateOne({ _id, stock: { $gte: qty } }, { $inc: { stock: -qty } })`, nếu `modifiedCount = 0` là hết hàng.
- **Transaction**: đặt hàng ghi nhiều collection (order, order item, kho, voucher, giỏ) nên gói trong `connection.transaction()`, lỗi ở đâu cũng rollback hết.
- **Thanh toán**: không tin FE. Chỉ đánh dấu paid sau khi webhook SePay được xác thực (API key, số tiền, mã giao dịch duy nhất).
- **JWT + refresh token**: access token ngắn hạn; refresh token lưu DB để thu hồi được, mỗi lần refresh thì cấp token mới và xoá token cũ.
- **Soft delete**: không xoá sản phẩm đã có trong đơn hàng; pre-query middleware tự thêm điều kiện `deleted != true`.
- **ESM trong Nest 12**: import tương đối phải có đuôi `.js`; dùng `import type` cho type của mongoose vì `emitDecoratorMetadata`.
