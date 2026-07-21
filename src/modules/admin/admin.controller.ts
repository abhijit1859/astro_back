import { Controller, Get, Post, Patch, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { AdminService } from './admin.service';

@ApiTags('Admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Get admin dashboard stats' })
  async getDashboard() {
    return this.adminService.getDashboardStats();
  }

  @Get('users')
  @ApiOperation({ summary: 'List users' })
  async getUsers(
    @Query('page') page?: number,
    @Query('search') search?: string,
    @Query('role') role?: string,
  ) {
    return this.adminService.getUsers(page, search, role);
  }

  @Patch('users/:id/ban')
  @ApiOperation({ summary: 'Ban/unban user' })
  async toggleBan(@Param('id') id: string, @Body() body: { isActive: boolean }) {
    return this.adminService.toggleUserBan(id, body.isActive);
  }

  @Get('astrologers/pending')
  @ApiOperation({ summary: 'Get pending astrologer approvals' })
  async getPendingAstrologers() {
    return this.adminService.getPendingAstrologers();
  }

  @Patch('astrologers/:id/approve')
  @ApiOperation({ summary: 'Approve/reject astrologer' })
  async approveAstrologer(@Param('id') id: string, @Body() body: { status: string }) {
    return this.adminService.approveAstrologer(id, body.status);
  }

  @Get('revenue')
  @ApiOperation({ summary: 'Get revenue analytics' })
  async getRevenue(@Query('period') period?: string) {
    return this.adminService.getRevenueAnalytics(period);
  }

  @Post('offers')
  @ApiOperation({ summary: 'Create offer code' })
  async createOffer(@Body() body: any) {
    return this.adminService.createOffer(body);
  }
}
