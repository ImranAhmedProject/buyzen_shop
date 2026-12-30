import { z } from 'zod';
import { PERMISSIONS, ROLE_IDS, ROLE_PERMISSIONS, ROLES, type Permission } from './roles';
export { PERMISSIONS, ROLES, type Permission };

const staffSchema = z.object({
  role: z.enum(ROLE_IDS), active: z.boolean(), name: z.string().default(''), email: z.string().default(''),
});
export type Staff = z.infer<typeof staffSchema>;
export const parseStaff = (data: unknown): Staff | null => staffSchema.safeParse(data).data ?? null;

/** Mirrors permFor() in firestore.rules. */
export const can = (staff: Staff | null, permission: Permission): boolean =>
  staff?.active === true && (staff.role === 'super_admin' || ROLE_PERMISSIONS[staff.role].includes(permission));
