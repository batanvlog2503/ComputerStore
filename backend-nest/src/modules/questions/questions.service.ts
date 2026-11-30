import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Question } from '../../schemas/question.schema.js';
import { User } from '../../schemas/user.schema.js';
import { getPagination } from '../../common/utils/query.util.js';
import { iRegex } from '../../common/utils/regex.util.js';
import { QuestionStatus } from './enums/question.enum.js';

// Hỏi đáp ở trang chủ: user gửi câu hỏi (pending) -> admin trả lời (approved)
// hoặc ẩn (hidden). Trang chủ chỉ hiện câu đã approved và có trả lời.
@Injectable()
export class QuestionsService {
  constructor(
    @InjectModel(Question.name) private readonly questionModel: Model<Question>,
    @InjectModel(User.name) private readonly userModel: Model<User>,
  ) {}

  private paginate(page: number, limit: number, total: number) {
    const totalPages = Math.ceil(total / limit);
    return { page, limit, total, totalPages, hasMore: page < totalPages };
  }

  create(userId: Types.ObjectId, content: string) {
    const trimmed = content.trim();
    if (!trimmed)
      throw new BadRequestException('Nội dung câu hỏi không được để trống');
    return this.questionModel.create({
      user_id: userId,
      content: trimmed,
      status: QuestionStatus.PENDING,
    });
  }

  async getPublic(query: Record<string, any>) {
    const { page, limit, skip } = getPagination(query, 5, 50);
    const filter = {
      status: QuestionStatus.APPROVED,
      admin_reply: { $ne: null },
    };
    const [questions, total] = await Promise.all([
      this.questionModel
        .find(filter)
        .populate('user_id', 'username email')
        .sort({ created_at: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      this.questionModel.countDocuments(filter),
    ]);
    return { pagination: this.paginate(page, limit, total), questions };
  }

  // GET /question/admin/all?search=&status=&page=&limit=
  async getAll(query: Record<string, any>) {
    const { page, limit, skip } = getPagination(query, 5, 50);
    const filter: Record<string, any> = {};

    // search theo username/email của người hỏi
    if (query.search?.trim()) {
      const users = await this.userModel
        .find({
          $or: [
            { username: iRegex(query.search.trim()) },
            { email: iRegex(query.search.trim()) },
          ],
        })
        .select('_id')
        .lean();
      if (users.length === 0)
        return { pagination: this.paginate(page, limit, 0), questions: [] };
      filter.user_id = { $in: users.map((u) => u._id) };
    }
    if (query.status) filter.status = query.status;

    const [questions, total] = await Promise.all([
      this.questionModel
        .find(filter)
        .populate('user_id', 'username email')
        .sort({ created_at: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      this.questionModel.countDocuments(filter),
    ]);
    return { pagination: this.paginate(page, limit, total), questions };
  }

  async getById(id: string) {
    const question = await this.questionModel
      .findById(id)
      .populate('user_id', 'username email')
      .lean();
    if (!question) throw new NotFoundException('Không tìm thấy câu hỏi');
    return question;
  }

  private async updateById(id: string, data: Partial<Question>) {
    const question = await this.questionModel
      .findByIdAndUpdate(id, data, {
        returnDocument: 'after',
        runValidators: true,
      })
      .populate('user_id', 'username email')
      .lean();
    if (!question) throw new NotFoundException('Không tìm thấy câu hỏi');
    return question;
  }

  reply(id: string, adminReply: string) {
    const trimmed = adminReply.trim();
    if (!trimmed)
      throw new BadRequestException('Nội dung phản hồi không được để trống');
    return this.updateById(id, {
      admin_reply: trimmed,
      status: QuestionStatus.APPROVED,
      replied_at: new Date(),
    });
  }

  hide(id: string) {
    return this.updateById(id, { status: QuestionStatus.HIDDEN });
  }

  async delete(id: string) {
    const question = await this.questionModel.findByIdAndDelete(id);
    if (!question) throw new NotFoundException('Không tìm thấy câu hỏi');
  }
}
