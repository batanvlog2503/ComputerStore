import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  UploadedFile,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { ApiResponse } from '../../common/api-response.js';
import {
  imageUploadOptions,
  originalProductName,
  randomProductName,
} from '../../common/upload/image-upload.options.js';
import { Roles } from '../../decorators/roles.decorators.js';
import { JwtAuthGuard } from '../../guard/jwt-auth.guard.js';
import { RolesGuard } from '../../guard/role.guard.js';
import { ParseObjectIdPipe } from '../../pipes/parse-object-id.pipe.js';
import { UserRole } from '../users/enums/user.enum.js';
import {
  AddProductImagesDto,
  SetMainImageDto,
} from './dto/product-image.dto.js';
import { ProductImagesService } from './product-images.service.js';

// Express: routes/productImage.js (mount tại /product-image)
@Controller('product-image')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ProductImagesController {
  constructor(private readonly imagesService: ProductImagesService) {}

  @Get(':productId')
  async getAll(@Param('productId', ParseObjectIdPipe) productId: string) {
    const images = await this.imagesService.getByProduct(productId);
    return ApiResponse.ok(
      { total: images.length, images },
      'get All images Successfully !!!',
    );
  }

  @Post('add')
  @Roles(UserRole.ADMIN)
  @UseInterceptors(
    FilesInterceptor(
      'image_url',
      10,
      imageUploadOptions('product', originalProductName),
    ),
  )
  async add(
    @Body() dto: AddProductImagesDto,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    const images = await this.imagesService.addImages(dto.product_id, files);
    return ApiResponse.ok({ images }, 'Add images successfully');
  }

  // Backend cũ đặt tên param là :productId nhưng thực chất là id của ẢNH cần thay
  @Put('update/:id')
  @Roles(UserRole.ADMIN)
  @UseInterceptors(
    FileInterceptor(
      'image_url',
      imageUploadOptions('product', originalProductName),
    ),
  )
  async update(
    @Param('id', ParseObjectIdPipe) id: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const image = await this.imagesService.replaceImage(id, file);
    return ApiResponse.ok({ image }, 'Update image successfully');
  }

  @Delete('delete/:id')
  @Roles(UserRole.ADMIN)
  async delete(@Param('id', ParseObjectIdPipe) id: string) {
    await this.imagesService.deleteImage(id);
    return ApiResponse.message('Xóa ảnh thành công');
  }

  @Put('set-main/:id')
  @Roles(UserRole.ADMIN)
  async setMain(@Param('id', ParseObjectIdPipe) id: string) {
    const productImage = await this.imagesService.setMainImage(id);
    return ApiResponse.ok({ productImage }, 'Set main image successfully');
  }
}

// /admin/products/:productId/images... trong routes/admin.js
@Controller('admin/products')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class ProductImagesAdminController {
  constructor(private readonly imagesService: ProductImagesService) {}

  @Post(':productId/images')
  @UseInterceptors(
    FilesInterceptor(
      'images',
      10,
      imageUploadOptions('product', randomProductName),
    ),
  )
  async upload(
    @Param('productId', ParseObjectIdPipe) productId: string,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    const images = await this.imagesService.addImages(productId, files);
    return ApiResponse.ok({ images }, 'Upload ảnh thành công');
  }

  @Put(':productId/images/main')
  async updateMain(
    @Param('productId', ParseObjectIdPipe) productId: string,
    @Body() dto: SetMainImageDto,
  ) {
    const image = await this.imagesService.setMainImage(dto.imageId, productId);
    return ApiResponse.ok({ image }, 'Cập nhật ảnh chính thành công');
  }

  @Delete('images/:imageId')
  async delete(@Param('imageId', ParseObjectIdPipe) imageId: string) {
    await this.imagesService.deleteImage(imageId);
    return ApiResponse.message('Xóa ảnh thành công');
  }
}
