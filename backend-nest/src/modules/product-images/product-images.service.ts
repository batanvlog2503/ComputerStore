import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import type { Connection } from 'mongoose';
import { Product } from '../../schemas/product.schema.js';
import { ProductImage } from '../../schemas/product-image.schema.js';
import { removePublicFile } from '../../common/utils/file.util.js';

const MAX_IMAGES = 10;

// Quy tắc: mỗi sản phẩm có tối đa 10 ảnh và đúng 1 ảnh is_main.
// Product.image_url luôn được đồng bộ theo ảnh chính.
@Injectable()
export class ProductImagesService {
  constructor(
    @InjectModel(ProductImage.name)
    private readonly imageModel: Model<ProductImage>,
    @InjectModel(Product.name) private readonly productModel: Model<Product>,
    @InjectConnection() private readonly connection: Connection,
  ) {}

  getByProduct(productId: string) {
    return this.imageModel
      .find({ product_id: productId })
      .sort({ is_main: -1 });
  }

  private async ensureProduct(productId: string) {
    if (!(await this.productModel.exists({ _id: productId }))) {
      throw new NotFoundException('Product not found');
    }
  }

  // Thêm nhiều ảnh. Nếu sản phẩm chưa có ảnh chính => ảnh đầu tiên thành ảnh chính.
  async addImages(productId: string, files: Express.Multer.File[] = []) {
    const urls = files.map((f) => `/product/${f.filename}`);
    try {
      if (files.length === 0)
        throw new BadRequestException('Không có ảnh để upload');
      await this.ensureProduct(productId);

      const count = await this.imageModel.countDocuments({
        product_id: productId,
      });
      if (count + files.length > MAX_IMAGES)
        throw new BadRequestException('Maximum 10 images');

      const hasMain = await this.imageModel.exists({
        product_id: productId,
        is_main: true,
      });
      const images = await this.imageModel.insertMany(
        urls.map((image_url, index) => ({
          product_id: productId,
          image_url,
          is_main: !hasMain && index === 0,
        })),
      );
      if (!hasMain) await this.syncProductImage(productId);
      return images;
    } catch (error) {
      await Promise.all(urls.map((url) => removePublicFile(url)));
      throw error;
    }
  }

  // Thay file của 1 ảnh (giữ nguyên _id, is_main)
  async replaceImage(imageId: string, file?: Express.Multer.File) {
    const image = await this.imageModel.findById(imageId);
    if (!image) {
      await removePublicFile(file ? `/product/${file.filename}` : null);
      throw new NotFoundException('Image not found');
    }
    if (!file) throw new BadRequestException('Image is required');

    const oldUrl = image.image_url;
    image.image_url = `/product/${file.filename}`;
    await image.save();
    await removePublicFile(oldUrl);
    if (image.is_main) await this.syncProductImage(String(image.product_id));
    return image;
  }

  // Đổi ảnh chính: bỏ is_main của mọi ảnh rồi set ảnh được chọn.
  // 2 lệnh ghi phải cùng thành công => chạy trong transaction.
  async setMainImage(imageId: string, productId?: string) {
    const image = await this.imageModel.findById(imageId);
    if (!image) throw new NotFoundException('Không tìm thấy ảnh');
    if (productId && String(image.product_id) !== String(productId)) {
      throw new BadRequestException('Ảnh không thuộc sản phẩm này');
    }

    await this.connection.transaction(async (session) => {
      await this.imageModel.updateMany(
        { product_id: image.product_id },
        { is_main: false },
        { session },
      );
      await this.imageModel.updateOne(
        { _id: image._id },
        { is_main: true },
        { session },
      );
    });
    await this.syncProductImage(String(image.product_id));
    return this.imageModel.findById(imageId);
  }

  // Xoá ảnh. Nếu xoá ảnh chính => ảnh còn lại đầu tiên thành ảnh chính.
  async deleteImage(imageId: string) {
    const image = await this.imageModel.findById(imageId);
    if (!image) throw new NotFoundException('Không tìm thấy ảnh');

    await this.imageModel.deleteOne({ _id: image._id });
    await removePublicFile(image.image_url);

    if (image.is_main) {
      const next = await this.imageModel.findOne({
        product_id: image.product_id,
      });
      if (next)
        await this.imageModel.updateOne({ _id: next._id }, { is_main: true });
      await this.syncProductImage(String(image.product_id));
    }
    return image;
  }

  // Product.image_url = ảnh chính hiện tại (FE một số trang đọc trực tiếp field này)
  private async syncProductImage(productId: string) {
    const main = await this.imageModel.findOne({
      product_id: productId,
      is_main: true,
    });
    await this.productModel.updateOne(
      { _id: new Types.ObjectId(productId) },
      { image_url: main?.image_url ?? '' },
    );
  }
}
