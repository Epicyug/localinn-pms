import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getSessionFromRequest } from "@/lib/auth"
import { logAudit } from "@/lib/audit"

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req)
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const rooms = await prisma.room.findMany({
    orderBy: { number: "asc" },
    include: {
      reservations: {
        where: { status: "active" },
        include: { guest: true },
        take: 1,
        orderBy: { createdAt: "desc" },
      },
      maintenanceFlags: {
        where: { status: "open" },
      },
    },
  })

  return NextResponse.json(rooms)
}

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req)
  if (!session || !["shift_lead", "owner"].includes(session.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const data = await req.json()
  const room = await prisma.room.create({
    data: {
      number: data.number,
      bedType: data.bedType,
      maxOccupancy: data.maxOccupancy,
      rate: data.rate,
      notes: data.notes,
    },
  })

  await logAudit("CREATE_ROOM", "room", room.id, session.userId, { number: room.number })
  return NextResponse.json(room, { status: 201 })
}
