import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Order } from '../../schemas/order.schema.js';
import { PaymentStatus } from '../orders/enums/order.enum.js';

// Payload SePay gửi sang khi tài khoản ngân hàng có biến động
export interface SepayWebhookPayload {
  id: number; // id giao dịch phía SePay (duy nhất)
  transferType: 'in' | 'out';
  transferAmount: number;
  content?: string;
  description?: string;
  referenceCode?: string;
}

// Thanh toán chuyển khoản qua SePay:
// 1. FE hiện QR, nội dung chuyển khoản chứa mã đơn "DHxxxxxxxx"
// 2. Khách chuyển tiền -> SePay gọi POST /payment/sepay/webhook
// 3. Server kiểm tra API key, mã đơn, số tiền rồi mới đánh dấu "paid"
// 4. FE poll GET /order/:id để thấy payment_status = paid
// => Chỉ tin webhook đã xác thực, KHÔNG bao giờ tin FE tự báo đã trả.
@Injectable()
export class PaymentsService {
  constructor(
    @InjectModel(Order.name) private readonly orderModel: Model<Order>,
    private readonly config: ConfigService,
  ) {}

  verifyApiKey(authorization?: string) {
    const expected = `Apikey ${this.config.get<string>('SEPAY_WEBHOOK_API_KEY')}`;
    if (
      !this.config.get('SEPAY_WEBHOOK_API_KEY') ||
      authorization !== expected
    ) {
      throw new UnauthorizedException('Unauthorized webhook');
    }
  }

  // Luôn trả 200 cho các trường hợp "bỏ qua" để SePay không gửi lại mãi
  async handleWebhook(body: SepayWebhookPayload): Promise<string> {
    if (body.transferType !== 'in') return 'Transaction ignored';

    const match = `${body.content ?? ''} ${body.description ?? ''}`.match(
      /DH\d+/,
    );
    if (!match) return 'Order code not found';

    const order = await this.orderModel.findOne({ order_code: match[0] });
    if (!order) return 'Order not found';
    if (order.payment_status === PaymentStatus.PAID)
      return 'Order already paid';
    if (Number(body.transferAmount) < Number(order.total_amount)) {
      return 'Insufficient payment amount';
    }
    // 1 giao dịch SePay chỉ được dùng cho 1 đơn
    if (
      body.id &&
      (await this.orderModel.exists({ sepay_transaction_id: body.id }))
    ) {
      return 'Transaction already processed';
    }

    // điều kiện payment_status != paid trong filter => SePay gửi trùng 2 lần cũng chỉ ghi 1 lần
    await this.orderModel.updateOne(
      { _id: order._id, payment_status: { $ne: PaymentStatus.PAID } },
      {
        payment_status: PaymentStatus.PAID,
        payment_reference: body.referenceCode ?? null,
        sepay_transaction_id: body.id ?? null,
        paid_at: new Date(),
      },
    );
    return 'Payment confirmed successfully';
  }
}
