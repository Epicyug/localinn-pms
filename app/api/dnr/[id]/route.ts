import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getSessionFromRequest } from "@/lib/auth"
import { logAudit } from "@/lib/audit"

// Remove from DNR - owner only
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSessionFromRequest(req)
  if (!session || session.role !== "owner") {
    return NextResponse.json({ error: "Owner access required" }, { status: 403 })
  }

  const { id } = await params
  const { ownerPin, removalNote } = await req.json()

  if (ownerPin !== process.env.OWNER_PIN) {
    return NextResponse.json({ error: "Invalid PIN" }, { status: 401 })
  }

  const entry = await prisma.dNREntry.update({
    where: { id },
    data: {
      removed: true,
      removedById: session.userId,
      removedAt: new Date(),
      removalNote,
    },
  })

  await logAudit("REMOVE_DNR", "dnr_entry", id, session.userId, {
    removalNote,
  })

  return NextResponse.json(entry)
}
