import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Brand } from '../../schemas/brand.schema.js';
import { removePublicFile } from '../../common/utils/file.util.js';
import { generateUniqueSlug, toSlug } from '../../common/utils/slug.util.js';
import { CreateBrandDto, UpdateBrandDto } from './dto/brand.dto.js';

@Injectable()
export class BrandsService {
  constructor(
    @InjectModel(Brand.name) private readonly brandModel: Model<Brand>,
  ) {}

  private uniqueSlug(name: string, excludeId?: string) {
    if (!toSlug(name)) throw new BadRequestException('Brand name is invalid');
    return generateUniqueSlug(
      name,
      (slug) => this.brandModel.findOne({ slug }),
      excludeId,
    );
  }

  getAllBrands() {
    return this.brandModel.find().lean();
  }

  async createBrand(dto: CreateBrandDto, file?: Express.Multer.File) {
    const logoUrl = file ? `/brand/${file.filename}` : '';
    try {
      if (!file) throw new BadRequestException('Logo is required');
      const name = dto.name.trim();
      if (!name) throw new BadRequestException('Brand name is required');
      if (await this.brandModel.exists({ name })) {
        throw new BadRequestException('Brand already exists');
      }
      const slug = await this.uniqueSlug(name);
      return await this.brandModel.create({ name, slug, logo_url: logoUrl });
    } catch (error) {
      // lỗi => xoá file vừa upload để không rác thư mục
      await removePublicFile(file ? logoUrl : null);
      throw error;
    }
  }

  async updateBrand(
    id: string,
    dto: UpdateBrandDto,
    file?: Express.Multer.File,
  ) {
    const oldBrand = await this.brandModel.findById(id);
    if (!oldBrand) throw new NotFoundException('Brand not found');

    const name = dto.name?.trim();
    if (!name) throw new BadRequestException('Brand name is required');

    const existed = await this.brandModel.findOne({ name });
    if (existed && String(existed._id) !== id) {
      throw new BadRequestException('Brand already exists');
    }

    const updateData: Partial<Brand> = {
      name,
      slug: await this.uniqueSlug(name, id),
    };
    if (file) updateData.logo_url = `/brand/${file.filename}`;

    const brand = await this.brandModel.findByIdAndUpdate(id, updateData, {
      returnDocument: 'after',
    });
    // có logo mới => xoá logo cũ trên đĩa
    if (file) await removePublicFile(oldBrand.logo_url);
    return brand;
  }

  async deleteBrand(id: string) {
    const brand = await this.brandModel.findById(id);
    if (!brand) throw new NotFoundException('Brand not found');
    await removePublicFile(brand.logo_url);
    await this.brandModel.findByIdAndDelete(id);
    return 'Delete brand successfully';
  }
}
