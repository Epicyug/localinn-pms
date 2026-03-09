import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getSessionFromRequest } from "@/lib/auth"
import { logAudit } from "@/lib/audit"

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req)
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { reservationId, guestId, signatureData } = await req.json()

  if (!signatureData || signatureData.length < 10) {
    return NextResponse.json({ error: "Signature is required" }, { status: 400 })
  }

  const form = await prisma.consentForm.create({
    data: {
      reservationId,
      guestId,
      signatureData,
      signedAt: new Date(),
    },
  })

  await logAudit("CONSENT_SIGNED", "consent_form", form.id, session.userId, {
    reservationId,
    guestId,
  })

  return NextResponse.json(form, { status: 201 })
}

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req)
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const reservationId = searchParams.get("reservationId")

  const form = await prisma.consentForm.findFirst({
    where: { reservationId: reservationId || undefined },
  })

  return NextResponse.json(form)
}
