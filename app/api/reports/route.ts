import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getSessionFromRequest } from "@/lib/auth"

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req)
  if (!session || session.role !== "owner") {
    return NextResponse.json({ error: "Owner access required" }, { status: 403 })
  }

  const { searchParams } = new URL(req.url)
  const from = searchParams.get("from") || new Date(Date.now() - 7 * 86400000).toISOString().split("T")[0]
  const to = searchParams.get("to") || new Date().toISOString().split("T")[0]

  const fromDate = new Date(from)
  const toDate = new Date(to)
  toDate.setHours(23, 59, 59)

  // Revenue by day
  const transactions = await prisma.transaction.findMany({
    where: {
      createdAt: { gte: fromDate, lte: toDate },
      voidedAt: null,
      type: { not: "void" },
    },
    include: {
      reservation: { include: { room: true } },
      loggedBy: { select: { name: true } },
    },
    orderBy: { createdAt: "asc" },
  })

  // Shift summaries
  const shifts = await prisma.shiftSession.findMany({
    where: {
      shiftDate: { gte: from, lte: to },
    },
    include: {
      outgoingStaff: { select: { name: true } },
      incomingStaff: { select: { name: true } },
    },
    orderBy: [{ shiftDate: "asc" }, { shiftNumber: "asc" }],
  })

  // DNR alerts
  const auditLogs = await prisma.auditLog.findMany({
    where: {
      action: { in: ["CHECK_IN", "CASH_DISCREPANCY_ALERT", "VOID_TRANSACTION", "ADD_DNR"] },
      createdAt: { gte: fromDate, lte: toDate },
    },
    include: { user: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  })

  // Summary stats
  const totalRevenue = transactions
    .filter((t) => !["void", "refund"].includes(t.type))
    .reduce((sum, t) => sum + t.amount, 0)

  const cashRevenue = transactions
    .filter((t) => t.method === "cash" && !["void", "refund"].includes(t.type))
    .reduce((sum, t) => sum + t.amount, 0)

  const cardRevenue = transactions
    .filter((t) => t.method === "card" && !["void", "refund"].includes(t.type))
    .reduce((sum, t) => sum + t.amount, 0)

  const checkIns = await prisma.reservation.count({
    where: { checkInDate: { gte: fromDate, lte: toDate } },
  })

  const occupiedRooms = await prisma.room.count({ where: { status: "occupied" } })
  const totalRooms = await prisma.room.count()

  const discrepancies = shifts.filter(
    (s) => s.discrepancy !== null && s.discrepancy !== 0
  )

  return NextResponse.json({
    period: { from, to },
    summary: {
      totalRevenue,
      cashRevenue,
      cardRevenue,
      checkIns,
      occupancyRate: totalRooms > 0 ? ((occupiedRooms / totalRooms) * 100).toFixed(1) : 0,
      discrepancyCount: discrepancies.length,
    },
    transactions,
    shifts,
    discrepancies,
    auditLogs,
  })
}
