import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AdminRoleGuard, canBanUsers, type StaffRequest } from '../auth/admin-role.guard.js';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard.js';
import { AdminService } from './admin.service.js';

@Controller('admin')
@UseGuards(SupabaseAuthGuard, AdminRoleGuard)
export class AdminController {
  constructor(private readonly admin: AdminService) {}
  @Get('access') access(@Req() req: Request) { return { allowed: true, canBan: canBanUsers((req as StaffRequest).staffRole) }; }
  @Get('reports') reports() { return this.admin.reports(); }
  @Post('reports/:reportId/resolve') resolve(@Param('reportId') id: string, @Req() req: Request) { return this.admin.resolveReport((req as StaffRequest).authUser.id, id); }
  @Post('messages/:messageId/hide') hideMessage(@Param('messageId', ParseIntPipe) id: number, @Req() req: Request) { return this.admin.hideMessage((req as StaffRequest).authUser.id, id); }
  @Post('streams/:streamId/end') endStream(@Param('streamId') id: string, @Req() req: Request) { return this.admin.endStream((req as StaffRequest).authUser.id, id); }
  @Post('users/:userId/ban') ban(@Param('userId') id: string, @Body() body: Record<string, unknown>, @Req() req: Request) {
    const staff = req as StaffRequest;
    return this.admin.ban(staff.authUser.id, staff.staffRole, id, body.reason);
  }
  @Delete('users/:userId/ban') unban(@Param('userId') id: string, @Req() req: Request) {
    const staff = req as StaffRequest;
    return this.admin.unban(staff.authUser.id, staff.staffRole, id);
  }
}
