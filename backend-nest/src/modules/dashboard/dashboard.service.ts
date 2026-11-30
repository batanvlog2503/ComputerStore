import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, PipelineStage } from 'mongoose';
import { Order } from '../../schemas/order.schema.js';
import { Product } from '../../schemas/product.schema.js';
import { Review } from '../../schemas/review.schema.js';
import { User } from '../../schemas/user.schema.js';
import { getPagination } from '../../common/utils/query.util.js';
import { OrderStatus } from '../orders/enums/order.enum.js';
import { ProductStatus } from '../products/enums/product.enum.js';
import { UserRole } from '../users/enums/user.enum.js';

const TIMEZONE = 'Asia/Ho_Chi_Minh';

// Thứ 2 tuần này 00:00 và thứ 2 tuần trước 00:00
function getWeekRange() {
  const startOfThisWeek = new Date();
  const day = startOfThisWeek.getDay();
  startOfThisWeek.setDate(
    startOfThisWeek.getDate() - (day === 0 ? 6 : day - 1),
  );
  startOfThisWeek.setHours(0, 0, 0, 0);
  const startOfLastWeek = new Date(startOfThisWeek);
  startOfLastWeek.setDate(startOfLastWeek.getDate() - 7);
  return { startOfThisWeek, startOfLastWeek };
}

// % thay đổi so với tuần trước
function calculateChange(thisWeek: number, lastWeek: number) {
  if (lastWeek === 0) return thisWeek > 0 ? 100 : 0;
  return Number((((thisWeek - lastWeek) / lastWeek) * 100).toFixed(1));
}

// 7 ngày gần nhất (00:00 của 6 ngày trước -> 23:59 hôm nay)
function last7Days() {
  const endDate = new Date();
  const startDate = new Date();
  startDate.setDate(endDate.getDate() - 6);
  startDate.setHours(0, 0, 0, 0);
  endDate.setHours(23, 59, 59, 999);
  return { startDate, endDate };
}

// Ngày không có dữ liệu => điền 0 để biểu đồ đủ 7 cột
function fillMissingDates(
  data: { date: string; [k: string]: unknown }[],
  startDate: Date,
  endDate: Date,
  field: string,
) {
  const map = new Map(data.map((item) => [item.date, item[field]]));
  const result: Record<string, unknown>[] = [];
  const current = new Date(startDate);
  while (current <= endDate) {
    const date = current.toLocaleDateString('en-CA', { timeZone: TIMEZONE }); // YYYY-MM-DD
    result.push({ date, [field]: map.get(date) || 0 });
    current.setDate(current.getDate() + 1);
  }
  return result;
}

// $group đếm/tính tổng "tất cả", "tuần này", "tuần trước" trong 1 lần quét
function weeklyGroup(
  dateField: string,
  sumField: string | number,
  prefix: string,
) {
  const { startOfThisWeek, startOfLastWeek } = getWeekRange();
  const sumValue = typeof sumField === 'number' ? sumField : `$${sumField}`;
  const thisWeek = { $gte: [`$${dateField}`, startOfThisWeek] };
  const lastWeek = {
    $and: [
      { $gte: [`$${dateField}`, startOfLastWeek] },
      { $lt: [`$${dateField}`, startOfThisWeek] },
    ],
  };
  return {
    $group: {
      _id: null,
      [`total${prefix}`]: { $sum: sumValue },
      thisWeek: { $sum: { $cond: [thisWeek, sumValue, 0] } },
      lastWeek: { $sum: { $cond: [lastWeek, sumValue, 0] } },
    },
  } as PipelineStage;
}

@Injectable()
export class DashboardService {
  constructor(
    @InjectModel(Order.name) private readonly orderModel: Model<Order>,
    @InjectModel(User.name) private readonly userModel: Model<User>,
    @InjectModel(Product.name) private readonly productModel: Model<Product>,
    @InjectModel(Review.name) private readonly reviewModel: Model<Review>,
  ) {}

  // GET /admin/dashboard - 4 thẻ thống kê + % so với tuần trước
  async getDashboard() {
    const completed = { $match: { status: OrderStatus.COMPLETED } };
    const [[revenue], [orders], [customers], [products], newReviews] =
      await Promise.all([
        this.orderModel.aggregate([
          completed,
          weeklyGroup('completed_at', 'total_amount', 'Revenue'),
        ]),
        this.orderModel.aggregate([
          completed,
          weeklyGroup('completed_at', 1, 'Orders'),
        ]),
        this.userModel.aggregate([
          { $match: { role: UserRole.USER } },
          weeklyGroup('created_at', 1, 'Customers'),
        ]),
        this.productModel.aggregate([
          { $match: { status: ProductStatus.ACTIVE, deleted: { $ne: true } } },
          weeklyGroup('created_at', 1, 'Products'),
        ]),
        this.reviewModel.countDocuments({
          created_at: { $gte: getWeekRange().startOfThisWeek },
        }),
      ]);

    return {
      totalRevenue: revenue?.totalRevenue ?? 0,
      totalOrders: orders?.totalOrders ?? 0,
      totalCustomers: customers?.totalCustomers ?? 0,
      totalProducts: products?.totalProducts ?? 0,
      newReviews,
      changes: {
        revenue: calculateChange(
          revenue?.thisWeek ?? 0,
          revenue?.lastWeek ?? 0,
        ),
        orders: calculateChange(orders?.thisWeek ?? 0, orders?.lastWeek ?? 0),
        customers: calculateChange(
          customers?.thisWeek ?? 0,
          customers?.lastWeek ?? 0,
        ),
        products: calculateChange(
          products?.thisWeek ?? 0,
          products?.lastWeek ?? 0,
        ),
        reviews: 0,
      },
    };
  }

  // Gom theo ngày (giờ VN) bằng $dateToString
  private dailyAggregate(
    match: Record<string, unknown>,
    dateField: string,
    value: Record<string, unknown>,
    name: string,
  ) {
    return this.orderModel.aggregate<{ date: string }>([
      { $match: match },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: `$${dateField}`,
              timezone: TIMEZONE,
            },
          },
          [name]: value,
        },
      },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, date: '$_id', [name]: 1 } },
    ]);
  }

  async getRevenueChart() {
    const { startDate, endDate } = last7Days();
    const data = await this.dailyAggregate(
      {
        status: OrderStatus.COMPLETED,
        completed_at: { $gte: startDate, $lte: endDate },
      },
      'completed_at',
      { $sum: '$total_amount' },
      'revenue',
    );
    return fillMissingDates(data, startDate, endDate, 'revenue');
  }

  async getOrdersChart() {
    const { startDate, endDate } = last7Days();
    const data = await this.dailyAggregate(
      { created_at: { $gte: startDate, $lte: endDate } },
      'created_at',
      { $sum: 1 },
      'orders',
    );
    return fillMissingDates(data, startDate, endDate, 'orders');
  }

  // Biểu đồ tròn trạng thái đơn
  async getOrderStatusChart() {
    const statuses = await this.orderModel.aggregate<{
      _id: string;
      count: number;
    }>([{ $group: { _id: '$status', count: { $sum: 1 } } }]);
    const totalOrders = statuses.reduce((sum, s) => sum + s.count, 0);
    const config: Record<string, { label: string; color: string }> = {
      pending: { label: 'Chờ xác nhận', color: '#f5a623' },
      shipping: { label: 'Đang giao', color: '#2f6fed' },
      completed: { label: 'Hoàn thành', color: '#22c55e' },
      cancelled: { label: 'Đã huỷ', color: '#ef4444' },
    };
    return Object.entries(config).map(([status, { label, color }]) => {
      const value = statuses.find((s) => s._id === status)?.count ?? 0;
      return {
        status,
        label,
        value,
        percent: totalOrders > 0 ? Math.round((value / totalOrders) * 100) : 0,
        color,
      };
    });
  }

  async getLatestProducts(query: Record<string, any>) {
    const { page, limit, skip } = getPagination(query, 5);
    const filter = { status: ProductStatus.ACTIVE };
    const [products, total] = await Promise.all([
      this.productModel
        .find(filter)
        .sort({ created_at: -1 })
        .skip(skip)
        .limit(limit)
        .populate('brand_id', 'name')
        .populate('category_id', 'name')
        .lean(),
      this.productModel.countDocuments(filter),
    ]);
    return {
      products,
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    };
  }

  getTopProducts(limit = 5) {
    return this.productModel
      .find({ status: ProductStatus.ACTIVE })
      .sort({ sold_count: -1 })
      .limit(Math.max(Number(limit) || 5, 1))
      .populate('brand_id', 'name')
      .populate('category_id', 'name')
      .lean();
  }
}
