import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiResponse } from '../../common/api-response.js';
import {
  brandName,
  imageUploadOptions,
} from '../../common/upload/image-upload.options.js';
import { Roles } from '../../decorators/roles.decorators.js';
import { JwtAuthGuard } from '../../guard/jwt-auth.guard.js';
import { RolesGuard } from '../../guard/role.guard.js';
import { ParseObjectIdPipe } from '../../pipes/parse-object-id.pipe.js';
import { UserRole } from '../users/enums/user.enum.js';
import { BrandsService } from './brands.service.js';
import { CreateBrandDto, UpdateBrandDto } from './dto/brand.dto.js';

// Express: routes/brand.js (mount tại /brand) + /admin/brands/all
// FileInterceptor('logo_url') = upload.single("logo_url") của multer
@Controller()
export class BrandsController {
  constructor(private readonly brandsService: BrandsService) {}

  @Get('brand/admin/all')
  async getAll() {
    const brands = await this.brandsService.getAllBrands();
    return ApiResponse.ok({ brands });
  }

  // FE trang "Thêm linh kiện" gọi /admin/brands (backend cũ thiếu route này)
  @Get(['admin/brands/all', 'admin/brands'])
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async adminGetAll() {
    const brands = await this.brandsService.getAllBrands();
    return ApiResponse.ok({ brands });
  }

  @Post('brand/admin/add')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @UseInterceptors(
    FileInterceptor('logo_url', imageUploadOptions('brand', brandName)),
  )
  async add(
    @Body() dto: CreateBrandDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const brand = await this.brandsService.createBrand(dto, file);
    return ApiResponse.ok({ brand }, 'Create brand successfully');
  }

  @Put('brand/admin/update/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @UseInterceptors(
    FileInterceptor('logo_url', imageUploadOptions('brand', brandName)),
  )
  async update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateBrandDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const brand = await this.brandsService.updateBrand(id, dto, file);
    return ApiResponse.ok({ brand }, 'update brand Successfully !!!');
  }

  @Delete('brand/admin/delete/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async delete(@Param('id', ParseObjectIdPipe) id: string) {
    return ApiResponse.message(await this.brandsService.deleteBrand(id));
  }
}
