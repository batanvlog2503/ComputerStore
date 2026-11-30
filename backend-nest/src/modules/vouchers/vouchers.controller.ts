import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiResponse } from '../../common/api-response.js';
import { CurrentUser } from '../../decorators/current-user.decorator.js';
import { Roles } from '../../decorators/roles.decorators.js';
import { JwtAuthGuard } from '../../guard/jwt-auth.guard.js';
import { RolesGuard } from '../../guard/role.guard.js';
import { ParseObjectIdPipe } from '../../pipes/parse-object-id.pipe.js';
import type { AuthUser } from '../auth/auth.interface.js';
import { UserRole } from '../users/enums/user.enum.js';
import {
  ApplyVoucherDto,
  ClaimVoucherDto,
  CreateVoucherDto,
  UpdateVoucherDto,
  ValidateVoucherDto,
} from './dto/voucher.dto.js';
import { VouchersService } from './vouchers.service.js';

// Express: routes/voucher.js (mount tại /voucher)
// Không gắn guard ở class vì có route public (intro, all, active).
@Controller('voucher')
export class VouchersController {
  constructor(private readonly vouchersService: VouchersService) {}

  @Get('intro')
  async intro() {
    const vouchers = await this.vouchersService.getIntroVouchers();
    return ApiResponse.ok({ vouchers }, 'Lấy 10 voucher mới nhất thành công');
  }

  @Get('my')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.USER)
  async my(@CurrentUser() user: AuthUser) {
    const vouchers = await this.vouchersService.getMyVouchers(user._id);
    return ApiResponse.ok(
      { total: vouchers.length, vouchers },
      'Lấy voucher của bạn thành công',
    );
  }

  @Post('apply')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.USER)
  async apply(@CurrentUser() user: AuthUser, @Body() dto: ApplyVoucherDto) {
    const data = await this.vouchersService.apply(
      user._id,
      dto.code,
      Number(dto.order_total),
    );
    return ApiResponse.ok({ data }, 'Áp dụng voucher thành công');
  }

  @Get('claimed-ids')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.USER)
  async claimedIds(@CurrentUser() user: AuthUser) {
    const voucherIds = await this.vouchersService.getClaimedIds(user._id);
    return ApiResponse.ok(
      { voucherIds },
      'Lấy danh sách voucher đã nhận thành công',
    );
  }

  @Get('all')
  async getAll(@Query() query: Record<string, any>) {
    const result = await this.vouchersService.getAll(query);
    return ApiResponse.ok(result, 'Lấy danh sách voucher thành công');
  }

  @Get('active')
  async active() {
    const vouchers = await this.vouchersService.getActiveVouchers();
    return ApiResponse.ok(
      { total: vouchers.length, vouchers },
      'Get active vouchers successfully',
    );
  }

  @Get('code/:code')
  @UseGuards(JwtAuthGuard)
  async getByCode(@Param('code') code: string) {
    const voucher = await this.vouchersService.getByCode(code);
    return ApiResponse.ok({ voucher }, 'Get voucher successfully');
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  async getById(@Param('id', ParseObjectIdPipe) id: string) {
    const voucher = await this.vouchersService.getById(id);
    return ApiResponse.ok({ voucher }, 'Get voucher successfully');
  }

  @Post('claim')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.USER)
  async claim(@CurrentUser() user: AuthUser, @Body() dto: ClaimVoucherDto) {
    const result = await this.vouchersService.claim(user._id, dto.voucherId);
    return ApiResponse.ok(result, 'Nhận voucher thành công');
  }

  @Post('validate')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.USER)
  async validate(@Body() dto: ValidateVoucherDto) {
    const result = await this.vouchersService.validate(
      dto.code,
      Number(dto.orderAmount),
    );
    return ApiResponse.ok(result, 'Voucher is valid');
  }
}

// /admin/voucher/... trong routes/admin.js
@Controller('admin/voucher')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class VouchersAdminController {
  constructor(private readonly vouchersService: VouchersService) {}

  @Post('add')
  async create(@Body() dto: CreateVoucherDto) {
    const voucher = await this.vouchersService.create(dto);
    return ApiResponse.ok({ voucher }, 'Create voucher successfully');
  }

  @Put('update/:id')
  async update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateVoucherDto,
  ) {
    const voucher = await this.vouchersService.update(id, dto);
    return ApiResponse.ok({ voucher }, 'Update voucher successfully');
  }

  @Delete('delete/:id')
  async delete(@Param('id', ParseObjectIdPipe) id: string) {
    return ApiResponse.message(await this.vouchersService.delete(id));
  }
}
