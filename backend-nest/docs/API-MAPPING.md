# Bảng đối chiếu API: Express → NestJS

URL, method, body và key trong response **giữ nguyên** như backend Express (`backend/src/routes`).
Response luôn có dạng `{ success, message?, <key>: data }`, lỗi có dạng `{ success: false, message, errors? }`.

Cột **Quyền**: `public` = không cần token · `login` = cần `Authorization: Bearer <accessToken>` · `user` / `admin` = cần đúng role.
Cột **Ghi chú** đánh dấu ⚠️ khi bản Nest khác bản Express (thường là sửa lỗi bảo mật hoặc bug).

## Auth – `modules/auth`
| Method | URL | Body | Response key | Quyền | Ghi chú |
|---|---|---|---|---|---|
| POST | /auth/register | username, email, phone, password | user | public | ⚠️ không trả password; tự tạo giỏ hàng |
| POST | /auth/login | email, password | user, accessToken, refreshToken, tokenType, createAt | public | ⚠️ không trả password |
| POST | /auth/refresh-token | refreshToken | accessToken, refreshToken | public | 401 thiếu token, 403 token sai/đã dùng |
| POST | /auth/logout | refreshToken | message | login | |

## User – `modules/users`
| Method | URL | Body | Response key | Quyền | Ghi chú |
|---|---|---|---|---|---|
| GET | /user/all | | total, page, limit, totalPages, users | user, admin | |
| GET | /user/me | | user | login | ⚠️ user đọc từ DB (không có password, iat, exp) |
| PATCH / PUT | /user/me, /user/update/me | username, phone | user | login | |
| GET | /admin/all-users | ?search&role&status&page&limit | total, page, limit, totalPages, users | admin | |
| GET | /admin/users/stats | | data | admin | |
| POST | /admin/add/users | username, email, password, phone?, role?, status? | user | admin | |
| PATCH | /admin/users/:id/status | status | user | admin | |
| PATCH | /admin/users/update/:id | username?, phone? | user | admin | |

## Address – `modules/addresses` (role user)
| Method | URL | Body | Response key | Ghi chú |
|---|---|---|---|---|
| GET | /address/all | | addresses | ⚠️ chỉ trả địa chỉ của chính user (bản cũ trả của mọi user) |
| GET | /address/my-address | | addresses | |
| POST | /address/add | receiver_name, phone, province, district, ward, detail, is_default? | address | tối đa 5 |
| PUT | /address/update/:id | như trên | address | |
| PATCH | /address/:id/default | | address | |
| DELETE | /address/delete/:id | | message | ⚠️ đếm theo user (bản cũ đếm toàn bảng) |

## Category – `modules/categories`
| Method | URL | Response key | Quyền | Ghi chú |
|---|---|---|---|---|
| GET | /category/test | (text) | public | |
| GET | /category/:slug | category | login | |
| PUT | /category/update/:id | category | admin | ⚠️ bản cũ public |
| DELETE | /category/delete/:id | message | admin | ⚠️ bản cũ public |
| GET | /admin/category/all/tree | stats, categories (cây) | public | |
| GET | /admin/categories/all, /admin/categories | stats, categories | admin | ⚠️ `/admin/categories` là route mới (FE AddComponent có gọi) |
| POST | /admin/category/add | category | admin | |
| PUT | /admin/category/update/:id | category | admin | ⚠️ bản cũ public |
| DELETE | /admin/category/delete/:id | message | admin | |

## Brand – `modules/brands` (multipart, field file `logo_url`)
| Method | URL | Response key | Quyền | Ghi chú |
|---|---|---|---|---|
| GET | /brand/admin/all | brands | public | |
| GET | /admin/brands/all, /admin/brands | brands | admin | ⚠️ `/admin/brands` là route mới |
| POST | /brand/admin/add | brand | admin | ⚠️ bản cũ cho cả role user |
| PUT | /brand/admin/update/:id | brand | admin | |
| DELETE | /brand/admin/delete/:id | message | admin | |

## Product – `modules/products`
| Method | URL | Response key | Quyền | Ghi chú |
|---|---|---|---|---|
| GET | /product/name/all | products | public | |
| GET | /product/slug/:slug | product | public | |
| GET | /product/all | total, products | public | ?search&category&brand&status&sort&order&page&limit |
| GET | /product/bestseller | total, products | login | |
| GET | /product/:productId | product, variants, images | public | |
| POST | /product/add, /admin/products/add | data {product, images, variants} | admin | multipart: field `images`, `variants` là chuỗi JSON |
| PUT | /product/update/:id, /admin/products/update/:productId | product | admin | ⚠️ `/product/update/:id` bản cũ luôn 404 |
| GET | /admin/products/all | data {total, page, limit, totalPages, products} | admin | |
| GET | /admin/products/all/stats | data {total, active, hidden, deleted} | admin | |
| GET | /admin/products/:productId | data | admin | |
| DELETE | /admin/products/:id/soft-delete | data | admin | xoá mềm |

## Product image – `modules/product-images`
| Method | URL | Response key | Quyền | Ghi chú |
|---|---|---|---|---|
| GET | /product-image/:productId | total, images | login | |
| POST | /product-image/add | images | admin | multipart `image_url[]` + `product_id` |
| PUT | /product-image/update/:id | image | admin | ⚠️ `:id` là id ảnh (bản cũ luôn 404) |
| DELETE | /product-image/delete/:id | message | admin | ⚠️ bản cũ luôn lỗi |
| PUT | /product-image/set-main/:id | productImage | admin | |
| POST | /admin/products/:productId/images | images | admin | multipart `images[]` |
| PUT | /admin/products/:productId/images/main | image | admin | body `imageId` |
| DELETE | /admin/products/images/:imageId | message | admin | |

## Product variant – `modules/product-variants`
| Method | URL | Response key | Quyền | Ghi chú |
|---|---|---|---|---|
| GET | /product-variant/image/all | variants, total, page, limit, totalPages | public | bộ lọc trang chủ: useCase, brand, inStock, minPrice, maxPrice, cpu, ram, storageCapacity, resolution, gpu, screenSize, sort |
| GET | /product-variant/top-selling | data {variants} | public | |
| GET | /product-variant/all/id | total, variants | login | ⚠️ bản cũ spread mảng ra object `{0:..,1:..}` |
| GET | /product-variant/all | total, variants | login | |
| GET | /product-variant/product/:productId | total, variants | login | |
| GET | /product-variant/:id | variant | public | |
| POST | /product-variant/add | variant | admin | |
| PUT | /product-variant/update/:id | variant | admin | sửa từng phần |
| DELETE | /product-variant/delete/:id | variant {message} | admin | ⚠️ bản cũ luôn 404 |
| POST | /admin/products/:productId/variants | variant | admin | ⚠️ route mới (FE EditProduct có gọi, bản cũ thiếu) |
| PUT | /admin/variants/:variantId | variant | admin | |
| DELETE | /admin/variants/:variantId | variant {message} | admin | |

## Cart – `modules/carts`
| Method | URL | Response key | Quyền | Ghi chú |
|---|---|---|---|---|
| GET | /cart/my-cart/all | cart, total, items | login | ⚠️ chưa có giỏ thì tự tạo |
| GET | /cart/all, /cart/:id, /cart/user/:userId | carts / cart | admin | ⚠️ bản cũ mọi user xem được |
| POST | /cart/add | cart | admin | |
| DELETE | /cart/delete/:id | message | admin | |
| POST | /cart-item/add | item (HTTP 200) | login | body variant_id, quantity |
| PUT | /cart-item/update/:id | item | chủ giỏ | ⚠️ thêm kiểm tra tồn kho + chủ giỏ |
| DELETE | /cart-item/delete/:id | message | chủ giỏ | |
| DELETE | /cart-item/clear/:cartId | message, deletedCount | chủ giỏ | |
| GET | /cart-item/:cartId | total, items | chủ giỏ | |
| GET | /cart-item/summary/:cartId | summary | chủ giỏ | |
| GET | /cart-item/all | total, cartItems | admin | |

## Order – `modules/orders`
| Method | URL | Response key | Quyền | Ghi chú |
|---|---|---|---|---|
| GET | /order/my-orders | orders(+items), total, page, limit, totalPages | user | |
| GET | /order/:id | order (+items) | chủ đơn / admin | ⚠️ thêm kiểm tra chủ đơn |
| GET | /order/code/:code | order | chủ đơn / admin | |
| POST | /order/add | order | user | body cart_item_ids, address_id, payment_method (cod/bank), note, product_user_voucher_id, shipping_user_voucher_id |
| PATCH | /order/:id/cancel, /order/cancel/:id | order {message} | user | chỉ đơn pending |
| GET | /order/all | như /admin/orders | admin | ⚠️ |
| PATCH | /order/update/:id/status, /order/status/:id | order | admin | ⚠️ bản cũ user tự đổi được |
| PUT | /order/update/:id | order | admin | ⚠️ chỉ sửa note, address_id |
| DELETE | /order/delete/:id | message | admin | ⚠️ |
| PATCH | /order/payment/:id | order | admin | ⚠️ bản cũ user tự đánh dấu "đã trả tiền" |
| GET | /admin/orders | total, page, limit, totalPages, stats, orders | admin | |
| PATCH | /admin/orders/:id/status | order | admin | ⚠️ đơn completed/cancelled không đổi được nữa |
| GET | /admin/orders/:id/items | total, items | admin | |
| GET/POST/PUT/DELETE | /order-item/... | items / item | xem: chủ đơn, sửa: admin | |

## Voucher – `modules/vouchers`
| Method | URL | Response key | Quyền |
|---|---|---|---|
| GET | /voucher/intro | vouchers | public |
| GET | /voucher/all | pagination, stats, vouchers | public |
| GET | /voucher/active | total, vouchers | public |
| GET | /voucher/my | total, vouchers | user |
| GET | /voucher/claimed-ids | voucherIds | user |
| POST | /voucher/claim | voucher, userVoucher (HTTP 200) | user |
| POST | /voucher/apply | data (HTTP 200) | user |
| POST | /voucher/validate | discount, finalAmount, voucher (HTTP 200) | user |
| GET | /voucher/code/:code, /voucher/:id | voucher | login |
| POST / PUT / DELETE | /admin/voucher/add, /update/:id, /delete/:id | voucher / message | admin |

## Khác
| Method | URL | Response key | Quyền | Module |
|---|---|---|---|---|
| POST | /payment/sepay/webhook | message | header `Authorization: Apikey <key>` | payments |
| POST | /wishlist/add/:productId | wishlist | user | wishlists |
| DELETE | /wishlist/remove/:productId | message | user | wishlists |
| GET | /wishlist/check/:productId | isWishlisted | public (có token thì kiểm tra) ⚠️ bản cũ lỗi 500 | wishlists |
| GET | /wishlist/all | wishlists | user | wishlists |
| POST | /contact/contact-message/add | data | user | contact-messages |
| GET / PATCH / DELETE | /contact/contact-message[/:id[/status]] | data / message | admin ⚠️ bản cũ cho cả user | contact-messages |
| POST | /question/add | data | login | questions |
| GET | /question/approved | data {pagination, questions} | public | questions |
| GET | /question/:id | data | login | questions |
| GET | /question/admin/all, /question/admin/:id | data | admin | questions |
| PATCH | /question/admin/:id/reply, /question/admin/:id/hide | data | admin | questions |
| DELETE | /question/admin/:id | message | admin | questions |
| GET/POST/PUT/DELETE | /review/... | reviews / review | login (sửa/xoá: chủ review) ⚠️ user_id lấy từ token | reviews |
| GET | /admin/dashboard, revenue-chart, orders-chart, order-statistic, latest-products | data | admin | dashboard |
| GET | /admin/top-products | products | admin | dashboard |

## Database (MongoDB, dùng chung với backend cũ)
| Collection | Schema Nest | Ghi chú |
|---|---|---|
| users | `schemas/user.schema.ts` | role: user/admin, status: active/inactive/blocked |
| refreshtokens | `refresh-token.schema.ts` | |
| addresses | `address.schema.ts` | user 1-n |
| categories | `category.schema.ts` | parent_id tự tham chiếu |
| brands | `brand.schema.ts` | |
| products | `product.schema.ts` | soft delete (`deleted`, `deletedAt`) |
| productimages | `product-image.schema.ts` | 1 ảnh `is_main` |
| productvariants | `product-variant.schema.ts` | sku unique, specs, price, discount_price, stock |
| carts / cartitems | `cart.schema.ts`, `cart-item.schema.ts` | 1 user 1 giỏ |
| orders / orderitems | `order.schema.ts`, `order-item.schema.ts` | order item lưu snapshot |
| vouchers / uservouchers | `voucher.schema.ts`, `user-voucher.schema.ts` | (user_id, voucher_id) unique |
| reviews, wishlists, contactmessages, questions | tương ứng | |
