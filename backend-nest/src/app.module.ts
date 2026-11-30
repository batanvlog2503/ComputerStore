import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { AddressesModule } from './modules/addresses/addresses.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { BrandsModule } from './modules/brands/brands.module.js';
import { CartsModule } from './modules/carts/carts.module.js';
import { CategoriesModule } from './modules/categories/categories.module.js';
import { ContactMessagesModule } from './modules/contact-messages/contact-messages.module.js';
import { DashboardModule } from './modules/dashboard/dashboard.module.js';
import { OrdersModule } from './modules/orders/orders.module.js';
import { PaymentsModule } from './modules/payments/payments.module.js';
import { ProductImagesModule } from './modules/product-images/product-images.module.js';
import { ProductVariantsModule } from './modules/product-variants/product-variants.module.js';
import { ProductsModule } from './modules/products/products.module.js';
import { QuestionsModule } from './modules/questions/questions.module.js';
import { ReviewsModule } from './modules/reviews/reviews.module.js';
import { UsersModule } from './modules/users/users.module.js';
import { VouchersModule } from './modules/vouchers/vouchers.module.js';
import { WishlistsModule } from './modules/wishlists/wishlists.module.js';

// AppModule = "routes/index.js" của Express: khai báo mọi module.
// Mỗi module tự có controller (route), service (logic), dto (validate), schema (model).
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: '.env' }),

    // = mongoose.connect(process.env.MONGO_URL) ở config/db/index.js
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.getOrThrow<string>('MONGO_URL'),
      }),
    }),

    AuthModule,
    UsersModule,
    AddressesModule,
    CategoriesModule,
    BrandsModule,
    ProductsModule,
    ProductImagesModule,
    ProductVariantsModule,
    CartsModule,
    OrdersModule,
    VouchersModule,
    PaymentsModule,
    ReviewsModule,
    WishlistsModule,
    ContactMessagesModule,
    QuestionsModule,
    DashboardModule,
  ],
})
export class AppModule {}
