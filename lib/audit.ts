import { prisma } from "./db"

export async function logAudit(
  action: string,
  entity: string,
  entityId: string | null,
  userId: string,
  details?: Record<string, unknown>
) {
  try {
    await prisma.auditLog.create({
      data: {
        action,
        entity,
        entityId,
        userId,
        details: details ? JSON.stringify(details) : null,
      },
    })
  } catch (err) {
    console.error("Audit log failed:", err)
  }
}
