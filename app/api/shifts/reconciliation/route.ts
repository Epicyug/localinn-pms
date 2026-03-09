import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getSessionFromRequest } from "@/lib/auth"
import { logAudit } from "@/lib/audit"

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req)
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const date =
    searchParams.get("date") ||
    (() => {
      const d = new Date()
      d.setDate(d.getDate() - 1)
      return d.toISOString().split("T")[0]
    })()

  const shifts = await prisma.shiftSession.findMany({
    where: { shiftDate: date },
    include: {
      outgoingStaff: { select: { name: true } },
      incomingStaff: { select: { name: true } },
    },
    orderBy: { shiftNumber: "asc" },
  })

  return NextResponse.json({ date, shifts })
}

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req)
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { date, bagCounts } = await req.json()
  // bagCounts: { shiftId: string, physicalCount: number }[]

  const results = []
  for (const bag of bagCounts) {
    const shift = await prisma.shiftSession.findUnique({
      where: { id: bag.shiftId },
    })
    if (!shift) continue

    const variance = bag.physicalCount - (shift.droppedCash || 0)
    results.push({
      shiftId: bag.shiftId,
      shiftNumber: shift.shiftNumber,
      systemAmount: shift.droppedCash,
      physicalCount: bag.physicalCount,
      variance,
    })

    if (variance !== 0) {
      await logAudit(
        "RECONCILIATION_DISCREPANCY",
        "shift_session",
        bag.shiftId,
        session.userId,
        { variance, date }
      )
    }
  }

  await logAudit("MORNING_RECONCILIATION", "shift_session", null, session.userId, {
    date,
    results,
  })

  return NextResponse.json({ results })
}
