import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import { ApiResponse } from '../../common/api-response.js';
import { PaymentsService } from './payments.service.js';
import type { SepayWebhookPayload } from './payments.service.js';

// Express: routes/payment.js (mount tại /payment)
// Route public (SePay gọi), xác thực bằng header "Authorization: Apikey <key>"
@Controller('payment')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('sepay/webhook')
  @HttpCode(HttpStatus.OK)
  async sepayWebhook(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: SepayWebhookPayload,
  ) {
    this.paymentsService.verifyApiKey(authorization);
    return ApiResponse.message(await this.paymentsService.handleWebhook(body));
  }
}
