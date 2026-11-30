import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiResponse } from '../../common/api-response.js';
import { Roles } from '../../decorators/roles.decorators.js';
import { JwtAuthGuard } from '../../guard/jwt-auth.guard.js';
import { RolesGuard } from '../../guard/role.guard.js';
import { ParseObjectIdPipe } from '../../pipes/parse-object-id.pipe.js';
import { UserRole } from '../users/enums/user.enum.js';
import {
  CreateVariantDto,
  PatchVariantDto,
  UpsertVariantDto,
} from './dto/product-variant.dto.js';
import { ProductVariantsService } from './product-variants.service.js';

// Express: routes/productVariant.js (mount tại /product-variant)
@Controller('product-variant')
export class ProductVariantsController {
  constructor(private readonly variantsService: ProductVariantsService) {}

  @Get('image/all')
  async getAllWithImage(@Query() query: Record<string, any>) {
    const result = await this.variantsService.getAllWithProductAndImage(query);
    return ApiResponse.ok(result, 'get all id variants successfully !!!');
  }

  @Get('top-selling')
  async getTopSelling(@Query('limit') limit?: string) {
    const data = await this.variantsService.getTopSelling(limit);
    return ApiResponse.ok({ data }, 'get variant top-selling successfully !!!');
  }

  @Get('all/id')
  @UseGuards(JwtAuthGuard)
  async getAllIds() {
    const result = await this.variantsService.getAllIds();
    return ApiResponse.ok(result, 'get all id variants successfully !!!');
  }

  @Get('all')
  @UseGuards(JwtAuthGuard)
  async getAll() {
    const result = await this.variantsService.getAll();
    return ApiResponse.ok(result, 'get all variants successfully !!!');
  }

  @Get('product/:productId')
  @UseGuards(JwtAuthGuard)
  async getByProduct(@Param('productId', ParseObjectIdPipe) productId: string) {
    const result = await this.variantsService.getByProduct(productId);
    return ApiResponse.ok(result, 'Get product By Id successfully !!!');
  }

  @Get(':id')
  async getById(@Param('id', ParseObjectIdPipe) id: string) {
    const variant = await this.variantsService.getById(id);
    return ApiResponse.ok({ variant }, 'get variant by id successfully !!!');
  }

  @Post('add')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async create(@Body() dto: CreateVariantDto) {
    const variant = await this.variantsService.create(dto);
    return ApiResponse.ok({ variant }, 'Create variant successfully');
  }

  @Delete('delete/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async delete(@Param('id', ParseObjectIdPipe) id: string) {
    const message = await this.variantsService.delete(id);
    return ApiResponse.ok({ variant: { message } }, 'Xóa phiên bản thành công');
  }

  @Put('update/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: PatchVariantDto,
  ) {
    const variant = await this.variantsService.patch(id, dto);
    return ApiResponse.ok({ variant }, 'Update variant successfully');
  }
}

// /admin/variants/... và /admin/products/:productId/variants trong routes/admin.js
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class ProductVariantsAdminController {
  constructor(private readonly variantsService: ProductVariantsService) {}

  // FE trang sửa sản phẩm gọi route này để thêm phiên bản (backend cũ thiếu route)
  @Post('products/:productId/variants')
  async createForProduct(
    @Param('productId', ParseObjectIdPipe) productId: string,
    @Body() dto: UpsertVariantDto,
  ) {
    const variant = await this.variantsService.createForProduct(productId, dto);
    return ApiResponse.ok({ variant }, 'Thêm phiên bản mới thành công');
  }

  @Put('variants/:variantId')
  async update(
    @Param('variantId', ParseObjectIdPipe) variantId: string,
    @Body() dto: UpsertVariantDto,
  ) {
    const variant = await this.variantsService.update(variantId, dto);
    return ApiResponse.ok(
      { variant },
      'Cập nhật phiên bản sản phẩm thành công',
    );
  }

  @Delete('variants/:variantId')
  async delete(@Param('variantId', ParseObjectIdPipe) variantId: string) {
    const message = await this.variantsService.delete(variantId);
    return ApiResponse.ok({ variant: { message } }, 'Xóa phiên bản thành công');
  }
}
