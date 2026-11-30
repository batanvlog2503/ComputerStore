import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Category } from '../../schemas/category.schema.js';
import { generateUniqueSlug } from '../../common/utils/slug.util.js';
import {
  CreateCategoryDto,
  UpdateCategoryDto,
} from './dto/create-category.dto.js';

type LeanCategory = Category & { _id: Types.ObjectId };
type CategoryNode = LeanCategory & { children: CategoryNode[] };

@Injectable()
export class CategoriesService {
  constructor(
    @InjectModel(Category.name) private readonly categoryModel: Model<Category>,
  ) {}

  private uniqueSlug(name: string, excludeId?: string) {
    return generateUniqueSlug(
      name,
      (slug) => this.categoryModel.findOne({ slug }),
      excludeId,
    );
  }

  private buildStats(categories: LeanCategory[]) {
    const parents = categories.filter((c) => !c.parent_id).length;
    return {
      total: categories.length,
      parents,
      children: categories.length - parents,
    };
  }

  // GET /admin/categories/all?search=
  async getAllCategories(search = '') {
    const categories = await this.categoryModel.find().lean<LeanCategory[]>();
    const keyword = search.trim().toLowerCase();
    const filtered = keyword
      ? categories.filter(
          (c) =>
            c.name.toLowerCase().includes(keyword) ||
            c.slug.toLowerCase().includes(keyword),
        )
      : categories;
    return { stats: this.buildStats(categories), categories: filtered };
  }

  // GET /admin/category/all/tree: dựng cây cha -> con bằng đệ quy
  async getCategoryTree() {
    const categories = await this.categoryModel.find().lean<LeanCategory[]>();
    const buildTree = (parentId: string | null): CategoryNode[] =>
      categories
        .filter((c) => (c.parent_id ? String(c.parent_id) : null) === parentId)
        .map((c) => ({ ...c, children: buildTree(String(c._id)) }));

    return { stats: this.buildStats(categories), categories: buildTree(null) };
  }

  async getCategoryBySlug(slug: string) {
    const category = await this.categoryModel.findOne({ slug });
    if (!category) throw new NotFoundException('Category not found');
    return category;
  }

  async createCategory(dto: CreateCategoryDto) {
    const parent_id = dto.parent_id || null;
    if (parent_id && !(await this.categoryModel.exists({ _id: parent_id }))) {
      throw new NotFoundException('Parent category not found');
    }
    const slug = await this.uniqueSlug(dto.name);
    return this.categoryModel.create({ name: dto.name, parent_id, slug });
  }

  async updateCategory(id: string, dto: UpdateCategoryDto) {
    const category = await this.categoryModel.findById(id);
    if (!category) throw new NotFoundException('Category not found');

    if (dto.parent_id && String(dto.parent_id) === String(id)) {
      throw new BadRequestException('A category cannot be its own parent');
    }
    if (
      dto.parent_id &&
      !(await this.categoryModel.exists({ _id: dto.parent_id }))
    ) {
      throw new BadRequestException('Parent category not found');
    }

    const updateData: Record<string, unknown> = {};
    if (dto.parent_id !== undefined)
      updateData.parent_id = dto.parent_id || null;
    if (dto.name) {
      updateData.name = dto.name;
      if (dto.name !== category.name)
        updateData.slug = await this.uniqueSlug(dto.name, id);
    }
    return this.categoryModel.findByIdAndUpdate(id, updateData, {
      returnDocument: 'after',
    });
  }

  async deleteCategory(id: string) {
    const category = await this.categoryModel.findById(id);
    if (!category) throw new NotFoundException('Category not found');

    if ((await this.categoryModel.countDocuments({ parent_id: id })) > 0) {
      throw new BadRequestException(
        'Cannot delete a category that still has child categories',
      );
    }
    await this.categoryModel.findByIdAndDelete(id);
    return 'Category deleted successfully';
  }
}
