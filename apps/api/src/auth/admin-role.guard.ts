import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { SupabaseService } from './supabase.service.js';

export type StaffRole = 'admin' | 'moderator';
export type StaffRequest = Request & { authUser: { id: string }; staffRole: StaffRole };

export function isStaffRole(role: unknown): role is StaffRole {
  return role === 'admin' || role === 'moderator';
}
export function canManageReports(role: unknown) { return isStaffRole(role); }
export function canBanUsers(role: unknown) { return role === 'admin'; }

@Injectable()
export class AdminRoleGuard implements CanActivate {
  constructor(private readonly supabase: SupabaseService) {}
  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<Request & { authUser?: { id: string }; staffRole?: StaffRole }>();
    if (!request.authUser?.id) throw new ForbiddenException('Staff access is required.');
    const { data, error } = await this.supabase.client.from('profiles').select('role').eq('id', request.authUser.id).maybeSingle();
    if (error || !isStaffRole(data?.role)) throw new ForbiddenException('Staff access is required.');
    request.staffRole = data.role;
    return true;
  }
}
