import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  Query,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiResponse } from '../../common/api-response.js';
import {
  imageUploadOptions,
  randomProductName,
} from '../../common/upload/image-upload.options.js';
import { Roles } from '../../decorators/roles.decorators.js';
import { JwtAuthGuard } from '../../guard/jwt-auth.guard.js';
import { RolesGuard } from '../../guard/role.guard.js';
import { ParseObjectIdPipe } from '../../pipes/parse-object-id.pipe.js';
import { UserRole } from '../users/enums/user.enum.js';
import { CreateProductDto, UpdateProductDto } from './dto/product.dto.js';
import { ProductsService } from './products.service.js';

// Express: routes/product.js (mount tại /product)
// Thứ tự quan trọng: các route tĩnh (name/all, slug/:slug, all, bestseller)
// phải khai báo TRƯỚC ':productId'.
@Controller('product')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get('name/all')
  async getIdAndName() {
    const products = await this.productsService.getIdAndName();
    return ApiResponse.ok({ products }, 'Get all products successfully');
  }

  @Get('slug/:slug')
  async getBySlug(@Param('slug') slug: string) {
    const product = await this.productsService.getProductBySlug(slug);
    return ApiResponse.ok({ product }, 'get Product By Slug Successfully !!!');
  }

  @Get('all')
  async getAll(@Query() query: Record<string, any>) {
    const { products, total } =
      await this.productsService.getAllProducts(query);
    return ApiResponse.ok({ total, products }, 'Get all products successfully');
  }

  @Get('bestseller')
  @UseGuards(JwtAuthGuard)
  async getBestSeller() {
    const products = await this.productsService.getBestSeller();
    return ApiResponse.ok(
      { total: products.length, products },
      'Get best seller products successfully',
    );
  }

  @Post('add')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @UseInterceptors(
    FilesInterceptor(
      'images',
      10,
      imageUploadOptions('product', randomProductName),
    ),
  )
  async create(
    @Body() dto: CreateProductDto,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    const data = await this.productsService.createProduct(dto, files);
    return ApiResponse.ok({ data }, 'Tạo sản phẩm thành công');
  }

  @Put('update/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateProductDto,
  ) {
    const product = await this.productsService.updateProduct(id, dto);
    return ApiResponse.ok({ product }, 'Update product successfully');
  }

  @Get(':productId')
  async getDetail(@Param('productId', ParseObjectIdPipe) productId: string) {
    const result = await this.productsService.getProductDetail(productId);
    return ApiResponse.ok(result, 'Get all product detail successfully');
  }
}
