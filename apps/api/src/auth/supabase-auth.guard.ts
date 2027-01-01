import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { SupabaseService } from './supabase.service.js';

export type AuthenticatedRequest = Request & { authUser: { id: string } };

@Injectable()
export class SupabaseAuthGuard implements CanActivate {
  constructor(private readonly supabase: SupabaseService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const authorization = request.headers.authorization;
    const match = authorization?.match(/^Bearer\s+([^\s]+)$/i);
    if (!match) throw new UnauthorizedException('A valid Supabase access token is required.');

    try {
      const { data, error } = await this.supabase.client.auth.getUser(match[1]);
      if (error || !data.user) throw new UnauthorizedException('The Supabase access token is invalid or expired.');
      (request as AuthenticatedRequest).authUser = { id: data.user.id };
      return true;
    } catch {
      throw new UnauthorizedException('The Supabase access token is invalid or expired.');
    }
  }
}
