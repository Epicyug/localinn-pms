import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getSessionFromRequest } from "@/lib/auth"
import { logAudit } from "@/lib/audit"

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req)
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const flags = await prisma.maintenanceFlag.findMany({
    where: { status: "open" },
    include: {
      room: true,
      createdBy: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
  })

  return NextResponse.json(flags)
}

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req)
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { roomId, description } = await req.json()

  const flag = await prisma.maintenanceFlag.create({
    data: {
      roomId,
      description,
      createdById: session.userId,
    },
  })

  // Block room from new check-ins
  await prisma.room.update({
    where: { id: roomId },
    data: { status: "maintenance" },
  })

  await logAudit("MAINTENANCE_FLAG", "maintenance_flag", flag.id, session.userId, {
    roomId,
    description,
  })

  return NextResponse.json(flag, { status: 201 })
}

export async function PATCH(req: NextRequest) {
  const session = await getSessionFromRequest(req)
  if (!session || !["shift_lead", "owner"].includes(session.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const { flagId } = await req.json()

  const flag = await prisma.maintenanceFlag.update({
    where: { id: flagId },
    data: {
      status: "cleared",
      clearedById: session.userId,
      clearedAt: new Date(),
    },
  })

  // Return room to available
  await prisma.room.update({
    where: { id: flag.roomId },
    data: { status: "available" },
  })

  await logAudit("MAINTENANCE_CLEARED", "maintenance_flag", flagId, session.userId, {})

  return NextResponse.json(flag)
}
