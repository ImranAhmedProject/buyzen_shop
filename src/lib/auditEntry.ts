export type AuditInput = {
  action: string; entity: string; entityId: string; summary: string;
  before?: Record<string, unknown> | null; after?: Record<string, unknown> | null;
};
type Actor = { uid: string; email: string; role: string };

/** Same keys and limits as the auditLogs rule, so the old admin can read it too. */
export const auditEntry = (actor: Actor, input: AuditInput) => ({
  actorUid: actor.uid, actorEmail: actor.email, actorRole: actor.role,
  action: input.action.slice(0, 80), entity: input.entity, entityId: input.entityId,
  summary: input.summary.slice(0, 600), before: input.before ?? null, after: input.after ?? null,
});
