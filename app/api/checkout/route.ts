import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getSessionFromRequest } from "@/lib/auth"
import { logAudit } from "@/lib/audit"

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req)
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { reservationId } = await req.json()

  const reservation = await prisma.reservation.findUnique({
    where: { id: reservationId },
    include: { room: true, guest: true },
  })

  if (!reservation) {
    return NextResponse.json({ error: "Reservation not found" }, { status: 404 })
  }

  // Update reservation status
  await prisma.reservation.update({
    where: { id: reservationId },
    data: { status: "checked_out" },
  })

  // Mark room for housekeeping
  await prisma.room.update({
    where: { id: reservation.roomId },
    data: { status: "checkout_today" },
  })

  // Create housekeeping task
  const today = new Date().toISOString().split("T")[0]
  await prisma.housekeepingTask.create({
    data: {
      roomId: reservation.roomId,
      taskDate: today,
      status: "pending",
    },
  })

  await logAudit("CHECK_OUT", "reservation", reservationId, session.userId, {
    guestName: reservation.guest.fullName,
    roomNumber: reservation.room.number,
  })

  return NextResponse.json({ success: true })
}
