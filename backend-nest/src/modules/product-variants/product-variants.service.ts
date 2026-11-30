import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Model, PipelineStage, Types } from 'mongoose';
import { Product } from '../../schemas/product.schema.js';
import { ProductVariant } from '../../schemas/product-variant.schema.js';
import { getPagination } from '../../common/utils/query.util.js';
import { iRegex } from '../../common/utils/regex.util.js';
import {
  CreateVariantDto,
  PatchVariantDto,
  UpsertVariantDto,
} from './dto/product-variant.dto.js';
import { VariantStatus } from './enums/product-variant.enum.js';

// Stage $lookup lấy ảnh chính của product (dùng chung cho 2 aggregate)
const MAIN_IMAGE_LOOKUP: PipelineStage = {
  $lookup: {
    from: 'productimages',
    let: { productId: '$product._id' },
    pipeline: [
      { $match: { $expr: { $eq: ['$product_id', '$$productId'] } } },
      { $match: { is_main: true } },
      { $limit: 1 },
    ],
    as: 'mainImage',
  },
};

@Injectable()
export class ProductVariantsService {
  constructor(
    @InjectModel(ProductVariant.name)
    private readonly variantModel: Model<ProductVariant>,
    @InjectModel(Product.name) private readonly productModel: Model<Product>,
  ) {}

  async getAll() {
    const [variants, total] = await Promise.all([
      this.variantModel.find().populate('product_id', 'name slug'),
      this.variantModel.countDocuments(),
    ]);
    return { total, variants };
  }

  async getAllIds() {
    const variants = await this.variantModel.find().select('_id product_id');
    return { total: variants.length, variants };
  }

  async getByProduct(productId: string) {
    const [variants, total] = await Promise.all([
      this.variantModel.find({ product_id: productId }).populate('product_id'),
      this.variantModel.countDocuments({ product_id: productId }),
    ]);
    return { total, variants };
  }

  getById(id: string) {
    return this.variantModel.findById(id);
  }

  // Bộ lọc trang chủ: /product-variant/image/all?useCase=&brand=&inStock=&minPrice=...
  private buildFilter(query: Record<string, any>) {
    const filter: Record<string, any> = {
      // aggregate không đi qua middleware soft delete => tự lọc sản phẩm đã xoá
      'product.deleted': { $ne: true },
    };
    const {
      useCase,
      brand,
      inStock,
      minPrice,
      maxPrice,
      cpu,
      ram,
      storageCapacity,
    } = query;
    const { resolution, gpu, screenSize } = query;

    if (useCase) filter.use_case = useCase;
    if (brand && isValidObjectId(brand))
      filter['product.brand_id'] = new Types.ObjectId(brand);
    if (inStock === '1' || inStock === 'true') filter.stock = { $gt: 0 };
    if (minPrice || maxPrice) {
      filter.price = {};
      if (minPrice) filter.price.$gte = Number(minPrice);
      if (maxPrice) filter.price.$lte = Number(maxPrice);
    }
    if (cpu) filter['specs.cpu'] = iRegex(cpu);
    if (ram) filter['specs.ram'] = Number(ram);
    if (storageCapacity)
      filter['specs.storage_capacity'] = Number(storageCapacity);
    if (resolution) filter['specs.screen_resolution'] = resolution;
    if (gpu) filter['specs.gpu'] = iRegex(gpu);
    if (screenSize) filter['specs.screen_size'] = Number(screenSize);
    return filter;
  }

  private buildSort(sort = 'popular'): Record<string, 1 | -1> {
    switch (sort) {
      case 'price_asc':
        return { price: 1 };
      case 'price_desc':
        return { price: -1 };
      case 'popular':
        return { 'product.sold_count': -1, _id: -1 };
      case 'hot':
        return { discount_percent: -1, _id: -1 };
      default:
        return { _id: -1 };
    }
  }

  // GET /product-variant/image/all - danh sách card ở trang chủ (mỗi variant 1 card)
  async getAllWithProductAndImage(query: Record<string, any>) {
    const { page, limit, skip } = getPagination(query, 40);

    const result = await this.variantModel.aggregate([
      // JOIN products
      {
        $lookup: {
          from: 'products',
          localField: 'product_id',
          foreignField: '_id',
          as: 'product',
        },
      },
      { $unwind: '$product' },
      { $match: this.buildFilter(query) },
      MAIN_IMAGE_LOOKUP,
      {
        $addFields: {
          image_url: { $arrayElemAt: ['$mainImage.image_url', 0] },
          product_name: '$product.name',
          product_slug: '$product.slug',
          // % giảm giá để sort "hot"
          discount_percent: {
            $cond: [
              {
                $and: [
                  { $ne: ['$discount_price', null] },
                  { $gt: ['$price', 0] },
                  { $lt: ['$discount_price', '$price'] },
                ],
              },
              {
                $multiply: [
                  {
                    $divide: [
                      { $subtract: ['$price', '$discount_price'] },
                      '$price',
                    ],
                  },
                  100,
                ],
              },
              0,
            ],
          },
        },
      },
      { $sort: this.buildSort(query.sort) },
      { $project: { product: 0, mainImage: 0 } },
      // $facet: 1 lần query lấy cả trang dữ liệu lẫn tổng số
      {
        $facet: {
          data: [{ $skip: skip }, { $limit: limit }],
          totalCount: [{ $count: 'count' }],
        },
      },
    ]);

    const variants = result[0]?.data ?? [];
    const total = result[0]?.totalCount[0]?.count ?? 0;
    return {
      variants,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  // GET /product-variant/top-selling?limit=
  async getTopSelling(limitQuery?: string) {
    const limit = Math.max(Math.min(Number(limitQuery) || 10, 20), 1);
    const variants = await this.variantModel.aggregate([
      {
        $lookup: {
          from: 'products',
          localField: 'product_id',
          foreignField: '_id',
          as: 'product',
        },
      },
      { $unwind: '$product' },
      {
        $match: {
          status: VariantStatus.ACTIVE,
          'product.status': 'active',
          'product.deleted': { $ne: true },
        },
      },
      { $sort: { 'product.sold_count': -1, _id: -1 } },
      { $limit: limit },
      MAIN_IMAGE_LOOKUP,
      {
        $addFields: {
          image_url: { $arrayElemAt: ['$mainImage.image_url', 0] },
          product_name: '$product.name',
          product_slug: '$product.slug',
          sold_count: '$product.sold_count',
        },
      },
      { $project: { product: 0, mainImage: 0 } },
    ]);
    return { variants };
  }

  // POST /product-variant/add
  async create(dto: CreateVariantDto) {
    const product = await this.productModel.findById(dto.product_id);
    if (!product) throw new NotFoundException('Product not found');
    if (await this.variantModel.exists({ sku: dto.sku })) {
      throw new BadRequestException('SKU already exists');
    }
    return this.variantModel.create({
      ...this.normalize(dto),
      product_id: product._id,
      use_case: dto.use_case ?? product.use_case,
    });
  }

  // POST /admin/products/:productId/variants (FE trang sửa sản phẩm)
  async createForProduct(productId: string, dto: UpsertVariantDto) {
    return this.create({ ...dto, product_id: productId } as CreateVariantDto);
  }

  // PUT /product-variant/update/:id - sửa từng phần
  async patch(id: string, dto: PatchVariantDto) {
    if (!(await this.variantModel.exists({ _id: id }))) {
      throw new NotFoundException('Variant not found');
    }
    if (dto.sku) await this.ensureSkuFree(dto.sku, id);
    return this.variantModel.findByIdAndUpdate(id, this.normalize(dto), {
      returnDocument: 'after',
      runValidators: true,
    });
  }

  // PUT /admin/variants/:variantId - FE gửi đủ field
  async update(variantId: string, dto: UpsertVariantDto) {
    if (!(await this.variantModel.exists({ _id: variantId }))) {
      throw new NotFoundException('Không tìm thấy phiên bản sản phẩm');
    }
    const data = this.normalize(dto);
    if (data.discount_price != null && data.discount_price > data.price!) {
      throw new BadRequestException(
        'Giá khuyến mãi không được lớn hơn giá bán',
      );
    }
    await this.ensureSkuFree(data.sku!, variantId);
    return this.variantModel.findByIdAndUpdate(
      variantId,
      { ...data, status: data.status || VariantStatus.ACTIVE },
      { returnDocument: 'after', runValidators: true },
    );
  }

  async delete(id: string) {
    const variant = await this.variantModel.findByIdAndDelete(id);
    if (!variant) throw new NotFoundException('Variant not found');
    return 'Delete variant successfully';
  }

  private async ensureSkuFree(sku: string, excludeId: string) {
    const existed = await this.variantModel.findOne({ sku: sku.trim() });
    if (existed && String(existed._id) !== String(excludeId)) {
      throw new BadRequestException('SKU đã tồn tại');
    }
  }

  // Ép kiểu số (form có thể gửi chuỗi "16") + trim chuỗi, chỉ giữ field hợp lệ
  private normalize(dto: PatchVariantDto) {
    const data: Partial<ProductVariant> = {};
    if (dto.sku !== undefined) data.sku = dto.sku.trim();
    if (dto.config_name !== undefined)
      data.config_name = dto.config_name.trim();
    if (dto.price !== undefined) data.price = Number(dto.price);
    if (dto.stock !== undefined) data.stock = Number(dto.stock);
    if (dto.status !== undefined) data.status = dto.status;
    if (dto.discount_price !== undefined) {
      data.discount_price =
        dto.discount_price === null || (dto.discount_price as unknown) === ''
          ? null
          : Number(dto.discount_price);
    }
    if (dto.specs) {
      data.specs = {
        cpu: dto.specs.cpu.trim(),
        ram: Number(dto.specs.ram),
        storage_capacity: Number(dto.specs.storage_capacity),
        storage_type: dto.specs.storage_type,
        gpu: dto.specs.gpu.trim(),
        screen_size: Number(dto.specs.screen_size),
        screen_resolution: dto.specs.screen_resolution?.trim() || '',
      };
    }
    return data;
  }
}
