import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { UserVoucher } from '../../schemas/user-voucher.schema.js';
import { Voucher } from '../../schemas/voucher.schema.js';
import { isDuplicateError } from '../../common/utils/db-error.util.js';
import { getPagination } from '../../common/utils/query.util.js';
import { iRegex } from '../../common/utils/regex.util.js';
import { SHIPPING_FEE } from '../orders/enums/order.enum.js';
import { CreateVoucherDto, UpdateVoucherDto } from './dto/voucher.dto.js';
import {
  UserVoucherStatus,
  VoucherStatus,
  VoucherType,
} from './enums/voucher.enum.js';
import { calculateDiscount } from './voucher-discount.util.js';

const SORTS: Record<string, Record<string, 1 | -1>> = {
  newest: { created_at: -1 },
  oldest: { created_at: 1 },
  expiring: { end_date: 1 },
  discount: { discount_value: -1, created_at: -1 },
  quantity: { quantity: -1, created_at: -1 },
};

// Luồng voucher: admin tạo voucher (có số lượng) -> user "nhận" (claim) vào ví
// (UserVoucher) -> khi đặt hàng chọn voucher trong ví -> dùng xong status = used.
@Injectable()
export class VouchersService {
  constructor(
    @InjectModel(Voucher.name) private readonly voucherModel: Model<Voucher>,
    @InjectModel(UserVoucher.name)
    private readonly userVoucherModel: Model<UserVoucher>,
  ) {}

  // GET /voucher/all?search=&status=&voucher_type=&discount_type=&available=&valid=&sort=
  async getAll(query: Record<string, any>) {
    const filter: Record<string, any> = {};
    if (query.search?.trim()) filter.code = iRegex(query.search.trim());
    for (const key of ['status', 'voucher_type', 'discount_type']) {
      if (query[key] && query[key] !== 'all') filter[key] = query[key];
    }
    if (query.available === 'true') filter.quantity = { $gt: 0 };
    if (query.valid === 'true') {
      const now = new Date();
      filter.start_date = { $lte: now };
      filter.end_date = { $gte: now };
    }
    const sort = SORTS[query.sort] ?? SORTS.newest;
    const { page, limit, skip } = getPagination(query, 10, 100);

    const [vouchers, total, active, expired, hidden] = await Promise.all([
      this.voucherModel.find(filter).sort(sort).skip(skip).limit(limit).lean(),
      this.voucherModel.countDocuments(filter),
      this.voucherModel.countDocuments({ status: VoucherStatus.ACTIVE }),
      this.voucherModel.countDocuments({ status: VoucherStatus.EXPIRED }),
      this.voucherModel.countDocuments({ status: VoucherStatus.INACTIVE }),
    ]);
    const totalPages = Math.ceil(total / limit);
    return {
      vouchers,
      stats: { total, active, expired, hidden },
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  }

  async getById(id: string) {
    const voucher = await this.voucherModel.findById(id);
    if (!voucher) throw new NotFoundException('Voucher not found');
    return voucher;
  }

  async getByCode(code: string) {
    const voucher = await this.voucherModel.findOne({ code });
    if (!voucher) throw new NotFoundException('Voucher not found');
    return voucher;
  }

  // Voucher đang chạy: active, còn lượt, trong thời gian hiệu lực
  getActiveVouchers() {
    const now = new Date();
    return this.voucherModel.find({
      status: VoucherStatus.ACTIVE,
      quantity: { $gt: 0 },
      start_date: { $lte: now },
      end_date: { $gte: now },
    });
  }

  getIntroVouchers() {
    return this.voucherModel
      .find({ status: VoucherStatus.ACTIVE })
      .sort({ created_at: -1 })
      .limit(10);
  }

  async create(dto: CreateVoucherDto) {
    if (await this.voucherModel.exists({ code: dto.code })) {
      throw new BadRequestException('Voucher code already exists');
    }
    return this.voucherModel.create(dto);
  }

  async update(id: string, dto: UpdateVoucherDto) {
    const voucher = await this.voucherModel.findById(id);
    if (!voucher) throw new NotFoundException('Voucher not found');
    if (
      dto.code &&
      dto.code !== voucher.code &&
      (await this.voucherModel.exists({ code: dto.code }))
    ) {
      throw new BadRequestException('Voucher code already exists');
    }
    // set + save() để validator discount_value <= 100 (percent) đọc được discount_type mới
    voucher.set(dto);
    return voucher.save();
  }

  async delete(id: string) {
    const voucher = await this.voucherModel.findByIdAndDelete(id);
    if (!voucher) throw new NotFoundException('Voucher not found');
    return 'Delete voucher successfully';
  }

  // POST /voucher/claim
  // Trừ lượt bằng 1 lệnh findOneAndUpdate có điều kiện quantity > 0 (atomic),
  // tránh 2 người cùng nhận lượt cuối.
  async claim(userId: Types.ObjectId, voucherId: string) {
    if (
      await this.userVoucherModel.exists({
        user_id: userId,
        voucher_id: voucherId,
      })
    ) {
      throw new BadRequestException('Bạn đã nhận voucher này rồi');
    }
    if (!(await this.voucherModel.exists({ _id: voucherId }))) {
      throw new NotFoundException('Voucher không tồn tại');
    }

    const now = new Date();
    const claimed = await this.voucherModel.findOneAndUpdate(
      {
        _id: voucherId,
        status: VoucherStatus.ACTIVE,
        quantity: { $gt: 0 },
        start_date: { $lte: now },
        end_date: { $gt: now },
      },
      { $inc: { quantity: -1 } },
      { returnDocument: 'after' },
    );
    if (!claimed) {
      throw new BadRequestException(
        'Voucher không còn lượt, chưa đến thời gian sử dụng hoặc đã hết hạn',
      );
    }

    try {
      const userVoucher = await this.userVoucherModel.create({
        user_id: userId,
        voucher_id: voucherId,
        status: UserVoucherStatus.AVAILABLE,
      });
      return { voucher: claimed, userVoucher };
    } catch (error) {
      // tạo UserVoucher lỗi => trả lại lượt đã trừ
      await this.voucherModel.updateOne(
        { _id: voucherId },
        { $inc: { quantity: 1 } },
      );
      if (isDuplicateError(error))
        throw new BadRequestException('Bạn đã nhận voucher này rồi');
      throw error;
    }
  }

  async getClaimedIds(userId: Types.ObjectId) {
    const rows = await this.userVoucherModel
      .find({ user_id: userId })
      .select('voucher_id -_id')
      .lean();
    return rows.map((r) => String(r.voucher_id));
  }

  // GET /voucher/my: voucher còn dùng được trong ví
  async getMyVouchers(userId: Types.ObjectId) {
    const rows = await this.userVoucherModel
      .find({ user_id: userId, status: UserVoucherStatus.AVAILABLE })
      .populate('voucher_id')
      .sort({ received_at: -1 });
    return rows
      .filter((row) => row.voucher_id)
      .map((row) => ({
        _id: row._id,
        status: row.status,
        received_at: row.received_at,
        used_at: row.used_at,
        voucher: row.voucher_id,
      }));
  }

  // POST /voucher/apply: tính thử số tiền giảm để FE hiển thị ở Checkout
  async apply(userId: Types.ObjectId, code: string, orderTotal: number) {
    const voucher = await this.voucherModel.findOne({ code });
    if (!voucher) {
      throw new BadRequestException(
        'Voucher không tồn tại hoặc đã ngừng hoạt động',
      );
    }
    const userVoucher = await this.userVoucherModel.findOne({
      user_id: userId,
      voucher_id: voucher._id,
      status: UserVoucherStatus.AVAILABLE,
    });
    if (!userVoucher) {
      throw new BadRequestException(
        'Bạn không sở hữu voucher này hoặc voucher đã được sử dụng',
      );
    }

    const now = new Date();
    if (voucher.start_date && new Date(voucher.start_date) > now) {
      throw new BadRequestException('Voucher chưa đến thời gian sử dụng');
    }
    if (voucher.end_date && new Date(voucher.end_date) < now) {
      throw new BadRequestException('Voucher đã hết hạn');
    }
    const minOrderValue = Number(voucher.min_order_value || 0);
    if (orderTotal < minOrderValue) {
      throw new BadRequestException(
        `Đơn hàng phải từ ${minOrderValue.toLocaleString('vi-VN')}đ để sử dụng voucher này`,
      );
    }

    // voucher ship giảm trên phí ship, voucher sản phẩm giảm trên tiền hàng
    const base =
      voucher.voucher_type === VoucherType.SHIPPING ? SHIPPING_FEE : orderTotal;
    return {
      user_voucher_id: userVoucher._id,
      voucher_id: voucher._id,
      code: voucher.code,
      voucher_type: voucher.voucher_type,
      discount_type: voucher.discount_type,
      discount_value: voucher.discount_value,
      discount_amount: calculateDiscount(voucher, base),
      min_order_value: voucher.min_order_value,
      max_discount: voucher.max_discount || null,
    };
  }

  // POST /voucher/validate: kiểm tra mã theo kiểu cũ (không cần nhận vào ví)
  async validate(code: string, orderAmount: number) {
    const voucher = await this.voucherModel.findOne({ code });
    if (!voucher) throw new NotFoundException('Voucher not found');
    if (voucher.status !== VoucherStatus.ACTIVE)
      throw new BadRequestException('Voucher is not active');
    if (voucher.quantity <= 0)
      throw new BadRequestException('Voucher has run out');
    const now = new Date();
    if (voucher.start_date > now)
      throw new BadRequestException('Voucher has not started yet');
    if (voucher.end_date < now)
      throw new BadRequestException('Voucher has expired');
    if (orderAmount < voucher.min_order_value) {
      throw new BadRequestException(
        `Minimum order value is ${voucher.min_order_value}`,
      );
    }
    const discount = calculateDiscount(voucher, orderAmount);
    return {
      voucher,
      discount,
      finalAmount: Math.max(orderAmount - discount, 0),
    };
  }
}
