import { describe, expect, it } from 'vitest';
import { PERMISSIONS, can, parseStaff, type Staff } from '../../src/lib/permissions';
import { ROLE_IDS } from '../../src/lib/permissions/roles';

const staff = (role: Staff['role'], active = true): Staff => ({ role, active, name: '', email: '' });

describe('staff permissions', () => {
  it('keeps the seven roles', () => expect(ROLE_IDS).toHaveLength(7));
  it('gives inactive staff nothing', () => {
    for (const role of ROLE_IDS) expect(PERMISSIONS.some((p) => can(staff(role, false), p))).toBe(false);
  });
  it('gives super_admin everything', () => expect(PERMISSIONS.every((p) => can(staff('super_admin'), p))).toBe(true));
  it('lets only super_admin manage staff', () =>
    expect(ROLE_IDS.filter((r) => can(staff(r), 'staff.manage'))).toEqual(['super_admin']));
  it('rejects customers and malformed staff documents', () => {
    expect(can(null, 'staff.manage')).toBe(false);
    expect(parseStaff(undefined)).toBeNull();
    expect(parseStaff({ role: 'owner', active: true })).toBeNull();
    expect(parseStaff({ role: 'super_admin', active: 'true' })).toBeNull();
  });
});
