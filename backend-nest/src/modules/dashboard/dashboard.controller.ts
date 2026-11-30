import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiResponse } from '../../common/api-response.js';
import { Roles } from '../../decorators/roles.decorators.js';
import { JwtAuthGuard } from '../../guard/jwt-auth.guard.js';
import { RolesGuard } from '../../guard/role.guard.js';
import { UserRole } from '../users/enums/user.enum.js';
import { DashboardService } from './dashboard.service.js';

// /admin/dashboard, /admin/revenue-chart... trong routes/admin.js
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('dashboard')
  async getDashboard() {
    return ApiResponse.ok(
      { data: await this.dashboardService.getDashboard() },
      'Get Dashboard Successfully',
    );
  }

  @Get('revenue-chart')
  async getRevenueChart() {
    return ApiResponse.ok(
      { data: await this.dashboardService.getRevenueChart() },
      'Get revenue chart  successfully !!!',
    );
  }

  @Get('orders-chart')
  async getOrdersChart() {
    return ApiResponse.ok(
      { data: await this.dashboardService.getOrdersChart() },
      'Get orders successfully !!!',
    );
  }

  @Get('order-statistic')
  async getOrderStatistic() {
    return ApiResponse.ok(
      { data: await this.dashboardService.getOrderStatusChart() },
      'get order statistic successfully !!!',
    );
  }

  @Get('latest-products')
  async getLatestProducts(@Query() query: Record<string, any>) {
    return ApiResponse.ok(
      { data: await this.dashboardService.getLatestProducts(query) },
      'Get latest products successfully',
    );
  }

  @Get('top-products')
  async getTopProducts(@Query('limit') limit?: string) {
    const products = await this.dashboardService.getTopProducts(
      Number(limit) || 5,
    );
    return ApiResponse.ok({ products }, 'Get top products successfully');
  }
}
