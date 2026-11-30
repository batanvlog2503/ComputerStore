import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Brand } from '../../schemas/brand.schema.js';
import { Category } from '../../schemas/category.schema.js';
import { Product } from '../../schemas/product.schema.js';
import { ProductImage } from '../../schemas/product-image.schema.js';
import { ProductVariant } from '../../schemas/product-variant.schema.js';
import { removePublicFile } from '../../common/utils/file.util.js';
import { getPagination } from '../../common/utils/query.util.js';
import { iRegex } from '../../common/utils/regex.util.js';
import { generateUniqueSlug } from '../../common/utils/slug.util.js';
import { VariantStatus } from '../product-variants/enums/product-variant.enum.js';
import { CreateProductDto, UpdateProductDto } from './dto/product.dto.js';
import { ProductStatus } from './enums/product.enum.js';

const SORTABLE_FIELDS = ['name', 'created_at', 'rating_avg', 'sold_count'];

@Injectable()
export class ProductsService {
  // Inject thêm Model của bảng liên quan (giống kickoff-store: ProductVariantsService
  // inject cả Repository<Product> để kiểm tra cha).
  constructor(
    @InjectModel(Product.name) private readonly productModel: Model<Product>,
    @InjectModel(Category.name) private readonly categoryModel: Model<Category>,
    @InjectModel(Brand.name) private readonly brandModel: Model<Brand>,
    @InjectModel(ProductVariant.name)
    private readonly variantModel: Model<ProductVariant>,
    @InjectModel(ProductImage.name)
    private readonly imageModel: Model<ProductImage>,
  ) {}

  private uniqueSlug(name: string) {
    return generateUniqueSlug(name, (slug) =>
      this.productModel.findOne({ slug }),
    );
  }

  private findByIdPopulated(id: string) {
    return this.productModel
      .findById(id)
      .populate('category_id', 'name slug')
      .populate('brand_id', 'name logo_url');
  }

  // GET /product/all?search=&category=&brand=&status=&sort=&order=&page=&limit=
  async getAllProducts(query: Record<string, any>) {
    const filter: Record<string, any> = {};
    if (query.search?.trim()) filter.name = iRegex(query.search.trim());
    if (query.category) filter.category_id = query.category;
    if (query.brand) filter.brand_id = query.brand;
    if (query.status) filter.status = query.status;

    const sort: Record<string, 1 | -1> = {};
    if (
      SORTABLE_FIELDS.includes(query.sort) &&
      ['asc', 'desc'].includes(query.order)
    ) {
      sort[query.sort] = query.order === 'asc' ? 1 : -1;
    }
    const { skip, limit } = getPagination(query, 50);

    const [products, total] = await Promise.all([
      this.productModel
        .find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate('category_id', 'name slug')
        .populate('brand_id', 'name logo_url'),
      this.productModel.countDocuments(filter),
    ]);
    return { products, total };
  }

  // GET /product/:productId - trang chi tiết: product + variant đang bán + ảnh (ảnh chính trước)
  async getProductDetail(productId: string) {
    const product = await this.findByIdPopulated(productId);
    if (!product) throw new NotFoundException('Product not found');

    const [variants, images] = await Promise.all([
      this.variantModel.find({
        product_id: productId,
        status: VariantStatus.ACTIVE,
      }),
      this.imageModel.find({ product_id: productId }).sort({ is_main: -1 }),
    ]);
    return { product, variants, images };
  }

  getIdAndName() {
    return this.productModel.find().select('_id name');
  }

  getBestSeller(limit = 10) {
    return this.productModel
      .find({ status: ProductStatus.ACTIVE })
      .sort({ sold_count: -1 })
      .limit(limit)
      .populate('category_id', 'name slug')
      .populate('brand_id', 'name logo_url');
  }

  async getProductBySlug(slug: string) {
    const product = await this.productModel.findOne({ slug });
    if (!product) throw new NotFoundException('Product not found');
    return product;
  }

  // POST /admin/products/add: tạo product + ảnh + nhiều variant trong 1 request
  async createProduct(
    dto: CreateProductDto,
    files: Express.Multer.File[] = [],
  ) {
    const uploadedUrls = files.map((f) => `/product/${f.filename}`);
    try {
      if (files.length === 0)
        throw new BadRequestException('Sản phẩm phải có ít nhất một ảnh');

      const mainIndex = Number(dto.mainImageIndex ?? 0);
      if (
        !Number.isInteger(mainIndex) ||
        mainIndex < 0 ||
        mainIndex >= files.length
      ) {
        throw new BadRequestException('Ảnh chính không hợp lệ');
      }

      const parsedVariants = this.parseVariants(dto.variants);

      if (!(await this.categoryModel.exists({ _id: dto.category_id }))) {
        throw new BadRequestException('Category not found');
      }
      if (!(await this.brandModel.exists({ _id: dto.brand_id }))) {
        throw new BadRequestException('Brand not found');
      }
      const skus = parsedVariants.map((v) => String(v.sku).trim());
      if (new Set(skus).size !== skus.length)
        throw new BadRequestException('SKU bị trùng');
      if (await this.variantModel.exists({ sku: { $in: skus } })) {
        throw new BadRequestException('SKU already exists');
      }

      // Kiểm tra hết rồi mới ghi DB (backend cũ tạo product trước rồi mới
      // validate variant => lỗi giữa chừng để lại product rác).
      const product = await this.productModel.create({
        category_id: dto.category_id,
        brand_id: dto.brand_id,
        name: dto.name,
        slug: await this.uniqueSlug(dto.name),
        use_case: dto.use_case,
        description: dto.description,
        status: dto.status || ProductStatus.ACTIVE,
        image_url: uploadedUrls[mainIndex],
      });

      try {
        const images = await this.imageModel.insertMany(
          uploadedUrls.map((image_url, index) => ({
            product_id: product._id,
            image_url,
            is_main: index === mainIndex,
          })),
        );
        const variants = await this.variantModel.insertMany(
          parsedVariants.map((v) =>
            this.toVariantData(v, product._id, dto.use_case),
          ),
        );
        return { product, images, variants };
      } catch (error) {
        // rollback thủ công (không dùng transaction cho đơn giản)
        await Promise.all([
          this.productModel.deleteOne({ _id: product._id }),
          this.imageModel.deleteMany({ product_id: product._id }),
          this.variantModel.deleteMany({ product_id: product._id }),
        ]);
        throw error;
      }
    } catch (error) {
      await Promise.all(uploadedUrls.map((url) => removePublicFile(url)));
      throw error;
    }
  }

  private parseVariants(raw: string): Record<string, any>[] {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new BadRequestException('Dữ liệu variants không hợp lệ');
    }
    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new BadRequestException('Sản phẩm phải có ít nhất một phiên bản');
    }
    parsed.forEach((v: Record<string, any>, index) => {
      if (!String(v?.sku ?? '').trim()) {
        throw new BadRequestException(
          `SKU phiên bản ${index + 1} không được để trống`,
        );
      }
      if (!String(v?.config_name ?? '').trim()) {
        throw new BadRequestException(
          `Tên cấu hình phiên bản ${index + 1} không được để trống`,
        );
      }
      if (!v.price || Number(v.price) <= 0) {
        throw new BadRequestException(
          `Giá phiên bản ${index + 1} không hợp lệ`,
        );
      }
      if (!v.specs) {
        throw new BadRequestException(
          `Thông số phiên bản ${index + 1} không được để trống`,
        );
      }
    });
    return parsed as Record<string, any>[];
  }

  private toVariantData(
    v: Record<string, any>,
    productId: Types.ObjectId,
    useCase: string,
  ) {
    const hasDiscount =
      v.discount_price !== null &&
      v.discount_price !== undefined &&
      v.discount_price !== '';
    return {
      product_id: productId,
      sku: String(v.sku).trim(),
      use_case: useCase,
      config_name: String(v.config_name).trim(),
      specs: {
        cpu: v.specs.cpu,
        ram: Number(v.specs.ram),
        storage_capacity: Number(v.specs.storage_capacity),
        storage_type: v.specs.storage_type,
        gpu: v.specs.gpu,
        screen_size: Number(v.specs.screen_size),
        screen_resolution: v.specs.screen_resolution,
      },
      price: Number(v.price),
      discount_price: hasDiscount ? Number(v.discount_price) : null,
      status: v.status || VariantStatus.ACTIVE,
      stock: Number(v.stock) || 0,
    };
  }

  // PUT /admin/products/update/:productId
  async updateProduct(productId: string, dto: UpdateProductDto) {
    if (!(await this.productModel.exists({ _id: productId }))) {
      throw new NotFoundException('Không tìm thấy sản phẩm');
    }
    if (!(await this.categoryModel.exists({ _id: dto.category_id }))) {
      throw new NotFoundException('Không tìm thấy danh mục');
    }
    if (!(await this.brandModel.exists({ _id: dto.brand_id }))) {
      throw new NotFoundException('Không tìm thấy thương hiệu');
    }
    const updateData: Partial<Product> = {
      name: dto.name.trim(),
      category_id: new Types.ObjectId(dto.category_id),
      brand_id: new Types.ObjectId(dto.brand_id),
      description: dto.description || '',
      status: dto.status || ProductStatus.ACTIVE,
      use_case: dto.use_case,
    };
    if (dto.slug) updateData.slug = dto.slug;
    return this.productModel.findByIdAndUpdate(productId, updateData, {
      returnDocument: 'after',
    });
  }

  // GET /admin/products/all?page=&limit=&search=&category=&status=&priceFrom=&priceTo=
  async adminGetProducts(query: Record<string, any>) {
    const { page, limit, skip } = getPagination(query, 10);

    const filter: Record<string, any> = { status: { $ne: 'deleted' } };
    if (query.search?.trim()) filter.name = iRegex(query.search.trim());
    if (query.status && query.status !== 'all') filter.status = query.status;
    if (
      query.category &&
      !['all', 'Tất cả danh mục'].includes(query.category)
    ) {
      filter.category_id = query.category;
    }

    const [products, total] = await Promise.all([
      this.productModel
        .find(filter)
        .populate({ path: 'category_id', select: 'name' })
        .sort({ created_at: -1 })
        .skip(skip)
        .limit(limit)
        .lean<(Product & { _id: Types.ObjectId; category_id: any })[]>(),
      this.productModel.countDocuments(filter),
    ]);

    if (products.length === 0) {
      return { products: [], total, page, limit, totalPages: 0 };
    }

    const productIds = products.map((p) => p._id);
    const [variants, mainImages] = await Promise.all([
      this.variantModel.find({ product_id: { $in: productIds } }).lean(),
      this.imageModel
        .find({ product_id: { $in: productIds }, is_main: true })
        .select('product_id image_url'),
    ]);

    // gom variant theo product để không phải query trong vòng lặp (tránh N+1)
    const variantsMap = new Map<string, typeof variants>();
    for (const v of variants) {
      const key = String(v.product_id);
      if (!variantsMap.has(key)) variantsMap.set(key, []);
      variantsMap.get(key)!.push(v);
    }
    const imageMap = new Map(
      mainImages.map((img) => [String(img.product_id), img.image_url]),
    );

    let result = products.map((product) => {
      const id = String(product._id);
      const productVariants = variantsMap.get(id) || [];
      const prices = productVariants
        .map((v) => v.discount_price)
        .filter((p): p is number => p != null);
      return {
        _id: product._id,
        name: product.name,
        created_at: product.created_at,
        min_price: prices.length > 0 ? Math.min(...prices) : null,
        totalStock: productVariants.reduce((sum, v) => sum + (v.stock || 0), 0),
        category: product.category_id
          ? { _id: product.category_id._id, name: product.category_id.name }
          : null,
        status: product.status,
        image_url: imageMap.get(id) || null,
        variants: productVariants,
      };
    });

    const { priceFrom, priceTo } = query;
    if (priceFrom || priceTo) {
      result = result.filter((p) => {
        const prices = p.variants.map((v) => v.discount_price ?? v.price);
        if (prices.length === 0) return false;
        const minPrice = Math.min(...prices);
        if (priceFrom && minPrice < Number(priceFrom)) return false;
        if (priceTo && minPrice > Number(priceTo)) return false;
        return true;
      });
    }

    return {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      products: result,
    };
  }

  // GET /admin/products/:productId
  async adminGetProductDetail(productId: string) {
    const product = await this.findByIdPopulated(productId);
    if (!product) throw new NotFoundException('Không tìm thấy sản phẩm');

    const [images, variants] = await Promise.all([
      this.imageModel
        .find({ product_id: productId })
        .sort({ is_main: -1 })
        .lean(),
      this.variantModel
        .find({ product_id: productId })
        .select('_id config_name sku price discount_price stock')
        .lean(),
    ]);
    const category = product.category_id as unknown as {
      _id: Types.ObjectId;
      name: string;
    } | null;
    return {
      _id: product._id,
      name: product.name,
      totalStock: variants.reduce((sum, v) => sum + (v.stock || 0), 0),
      created_at: product.created_at,
      category: category ? { _id: category._id, name: category.name } : null,
      status: product.status,
      images,
      variants,
    };
  }

  // GET /admin/products/all/stats
  async getProductStats() {
    const [total, active, hidden, deleted] = await Promise.all([
      this.productModel.countDocuments({ deleted: { $ne: true } }),
      this.productModel.countDocuments({
        status: ProductStatus.ACTIVE,
        deleted: { $ne: true },
      }),
      this.productModel.countDocuments({
        status: ProductStatus.HIDDEN,
        deleted: { $ne: true },
      }),
      this.productModel.countDocuments({ deleted: true }),
    ]);
    return { total, active, hidden, deleted };
  }

  // DELETE /admin/products/:id/soft-delete: chỉ đánh dấu deleted, không xoá thật
  // (đơn hàng cũ vẫn tham chiếu tới sản phẩm này)
  async softDelete(productId: string, deletedBy?: Types.ObjectId) {
    if (!(await this.productModel.exists({ _id: productId }))) {
      throw new NotFoundException('Product not found');
    }
    return this.productModel.updateOne(
      { _id: productId },
      { deleted: true, deletedAt: new Date(), deletedBy },
    );
  }
}
