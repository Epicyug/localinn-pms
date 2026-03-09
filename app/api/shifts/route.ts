import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getSessionFromRequest } from "@/lib/auth"
import { logAudit } from "@/lib/audit"

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req)
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const date = searchParams.get("date") || new Date().toISOString().split("T")[0]

  const sessions = await prisma.shiftSession.findMany({
    where: { shiftDate: date },
    include: {
      outgoingStaff: { select: { name: true } },
      incomingStaff: { select: { name: true } },
      transactions: true,
    },
    orderBy: { shiftNumber: "asc" },
  })

  return NextResponse.json(sessions)
}

// Start a new shift session
export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req)
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { shiftNumber, incomingStaffId } = await req.json()
  const today = new Date().toISOString().split("T")[0]

  // Check for existing open shift and close it first
  const existingOpen = await prisma.shiftSession.findFirst({
    where: { shiftDate: today, status: "open" },
  })

  if (existingOpen) {
    return NextResponse.json(
      { error: "There is already an open shift. Complete closeout first." },
      { status: 400 }
    )
  }

  const shift = await prisma.shiftSession.create({
    data: {
      shiftNumber,
      shiftDate: today,
      incomingStaffId: incomingStaffId || session.userId,
      status: "open",
    },
  })

  await logAudit("SHIFT_OPEN", "shift_session", shift.id, session.userId, {
    shiftNumber,
    date: today,
  })

  return NextResponse.json(shift, { status: 201 })
}
