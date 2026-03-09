import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getSessionFromRequest } from "@/lib/auth"
import { logAudit } from "@/lib/audit"

// POST /api/checkin - Create a new reservation and check in a guest
export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req)
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const data = await req.json()
  const {
    fullName,
    idNumber,
    roomId,
    nights,
    paymentMethod,
    amountPaid,
    rateOverride,
  } = data

  // Check DNR
  const dnrMatch = await prisma.dNREntry.findFirst({
    where: {
      removed: false,
      OR: [
        { fullName: { equals: fullName } },
        { idNumber },
      ],
    },
  })

  if (dnrMatch) {
    return NextResponse.json(
      {
        error: "DNR_MATCH",
        dnr: dnrMatch,
        message: "Guest is on the Do Not Rent list",
      },
      { status: 400 }
    )
  }

  // Get room
  const room = await prisma.room.findUnique({ where: { id: roomId } })
  if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 })
  if (room.status !== "available") {
    return NextResponse.json({ error: "Room is not available" }, { status: 400 })
  }

  // Apply rate override if provided (requires shift_lead or owner)
  let rate = room.rate
  if (rateOverride && rateOverride !== room.rate) {
    if (!["shift_lead", "owner"].includes(session.role)) {
      return NextResponse.json(
        { error: "Rate override requires shift lead or owner" },
        { status: 403 }
      )
    }
    rate = rateOverride
    await logAudit("RATE_OVERRIDE", "room", roomId, session.userId, {
      originalRate: room.rate,
      newRate: rateOverride,
      reason: data.rateReason,
    })
  }

  const checkInDate = new Date()
  const checkOutDate = new Date()
  checkOutDate.setDate(checkOutDate.getDate() + nights)

  const totalAmount = rate * nights

  // Find or create guest
  let guest = await prisma.guest.findFirst({
    where: { idNumber },
  })
  if (!guest) {
    guest = await prisma.guest.create({
      data: { fullName, idNumber },
    })
  }

  // Get open shift session
  const today = new Date().toISOString().split("T")[0]
  let shiftSession = await prisma.shiftSession.findFirst({
    where: { shiftDate: today, status: "open" },
    orderBy: { createdAt: "desc" },
  })

  // Create reservation
  const reservation = await prisma.reservation.create({
    data: {
      guestId: guest.id,
      roomId,
      checkInDate,
      checkOutDate,
      nights,
      baseAmount: totalAmount,
      totalAmount: totalAmount,
      status: "active",
    },
  })

  // Create transaction
  await prisma.transaction.create({
    data: {
      reservationId: reservation.id,
      shiftSessionId: shiftSession?.id,
      type: "checkin",
      amount: amountPaid,
      method: paymentMethod,
      description: `Check-in: Room ${room.number}, ${nights} night(s)`,
      loggedById: session.userId,
    },
  })

  // Update room status
  await prisma.room.update({
    where: { id: roomId },
    data: { status: "occupied" },
  })

  // Update shift expected cash if cash payment
  if (paymentMethod === "cash" && shiftSession) {
    await prisma.shiftSession.update({
      where: { id: shiftSession.id },
      data: { expectedCash: { increment: amountPaid } },
    })
  }

  await logAudit("CHECK_IN", "reservation", reservation.id, session.userId, {
    guestName: fullName,
    roomNumber: room.number,
    nights,
    amount: totalAmount,
    method: paymentMethod,
  })

  return NextResponse.json({ reservation, guest }, { status: 201 })
}
