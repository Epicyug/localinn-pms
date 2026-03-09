import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getSessionFromRequest } from "@/lib/auth"
import { logAudit } from "@/lib/audit"

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSessionFromRequest(req)
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { id } = await params
  const data = await req.json()

  // Rate override requires shift_lead or owner
  if (data.rate !== undefined && !["shift_lead", "owner"].includes(session.role)) {
    return NextResponse.json({ error: "Forbidden: rate override requires shift lead or owner" }, { status: 403 })
  }

  const room = await prisma.room.update({
    where: { id },
    data: {
      ...(data.status && { status: data.status }),
      ...(data.notes !== undefined && { notes: data.notes }),
      ...(data.rate !== undefined && { rate: data.rate }),
    },
  })

  await logAudit("UPDATE_ROOM", "room", id, session.userId, data)
  return NextResponse.json(room)
}
