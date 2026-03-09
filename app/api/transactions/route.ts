import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getSessionFromRequest } from "@/lib/auth"
import { logAudit } from "@/lib/audit"

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req)
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { reservationId, type, amount, method, description, voidId, voidReason, ownerPin } = await req.json()

  // Void requires owner pin
  if (type === "void") {
    if (session.role !== "owner" && session.role !== "shift_lead") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    if (ownerPin !== process.env.OWNER_PIN) {
      return NextResponse.json({ error: "Invalid owner PIN" }, { status: 401 })
    }

    // Mark original as voided
    await prisma.transaction.update({
      where: { id: voidId },
      data: {
        voidedAt: new Date(),
        voidReason,
        voidedById: session.userId,
      },
    })

    const voidTx = await prisma.transaction.create({
      data: {
        reservationId,
        type: "void",
        amount: -amount,
        method,
        description: `VOID: ${voidReason}`,
        loggedById: session.userId,
      },
    })

    await logAudit("VOID_TRANSACTION", "transaction", voidId, session.userId, {
      reason: voidReason,
      amount,
    })

    return NextResponse.json(voidTx, { status: 201 })
  }

  // Extra charge
  const today = new Date().toISOString().split("T")[0]
  const shiftSession = await prisma.shiftSession.findFirst({
    where: { shiftDate: today, status: "open" },
  })

  const tx = await prisma.transaction.create({
    data: {
      reservationId,
      shiftSessionId: shiftSession?.id,
      type,
      amount,
      method,
      description,
      loggedById: session.userId,
    },
  })

  // Add extra charge record
  if (type === "extra_charge" && reservationId) {
    await prisma.extraCharge.create({
      data: {
        reservationId,
        description,
        amount,
        addedBy: session.name,
      },
    })

    await prisma.reservation.update({
      where: { id: reservationId },
      data: { totalAmount: { increment: amount } },
    })
  }

  // Update shift expected cash
  if (method === "cash" && shiftSession) {
    await prisma.shiftSession.update({
      where: { id: shiftSession.id },
      data: { expectedCash: { increment: amount } },
    })
  }

  await logAudit("ADD_TRANSACTION", "transaction", tx.id, session.userId, {
    type,
    amount,
    method,
  })

  return NextResponse.json(tx, { status: 201 })
}

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req)
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const reservationId = searchParams.get("reservationId")

  const txs = await prisma.transaction.findMany({
    where: { reservationId: reservationId || undefined },
    include: { loggedBy: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  })

  return NextResponse.json(txs)
}
