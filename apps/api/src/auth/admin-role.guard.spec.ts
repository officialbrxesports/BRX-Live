import { describe, expect, it } from 'vitest';
import { canBanUsers, canManageReports, isStaffRole } from './admin-role.guard.js';

describe('staff permissions', () => {
  it('allows admins and moderators to use moderation tools', () => {
    expect(canManageReports('admin')).toBe(true);
    expect(canManageReports('moderator')).toBe(true);
    expect(canManageReports('user')).toBe(false);
    expect(isStaffRole('admin')).toBe(true);
  });
  it('restricts bans to admins', () => {
    expect(canBanUsers('admin')).toBe(true);
    expect(canBanUsers('moderator')).toBe(false);
    expect(canBanUsers('user')).toBe(false);
  });
});
