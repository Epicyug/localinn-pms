import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getSessionFromRequest } from "@/lib/auth"
import { logAudit } from "@/lib/audit"

// Complete shift closeout
export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req)
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { shiftId, countedCash, droppedCash, witnessStaffId } = await req.json()

  const shift = await prisma.shiftSession.findUnique({
    where: { id: shiftId },
    include: { transactions: true },
  })

  if (!shift) return NextResponse.json({ error: "Shift not found" }, { status: 404 })
  if (shift.status === "closed") {
    return NextResponse.json({ error: "Shift already closed" }, { status: 400 })
  }

  const discrepancy = countedCash - shift.expectedCash

  const closed = await prisma.shiftSession.update({
    where: { id: shiftId },
    data: {
      outgoingStaffId: session.userId,
      incomingStaffId: witnessStaffId,
      countedCash,
      droppedCash,
      discrepancy,
      status: "closed",
      closedAt: new Date(),
    },
  })

  await logAudit("SHIFT_CLOSEOUT", "shift_session", shiftId, session.userId, {
    expectedCash: shift.expectedCash,
    countedCash,
    droppedCash,
    discrepancy,
    witnessStaffId,
  })

  // Notify owner if discrepancy
  if (discrepancy !== 0) {
    await logAudit(
      "CASH_DISCREPANCY_ALERT",
      "shift_session",
      shiftId,
      session.userId,
      { discrepancy, shiftNumber: shift.shiftNumber, date: shift.shiftDate }
    )
  }

  return NextResponse.json(closed)
}
