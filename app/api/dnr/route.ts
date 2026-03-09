import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getSessionFromRequest } from "@/lib/auth"
import { logAudit } from "@/lib/audit"

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req)
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const search = searchParams.get("search")
  const showRemoved = searchParams.get("showRemoved") === "true"

  const entries = await prisma.dNREntry.findMany({
    where: {
      ...(showRemoved ? {} : { removed: false }),
      ...(search
        ? {
            OR: [
              { fullName: { contains: search } },
              { idNumber: { contains: search } },
            ],
          }
        : {}),
    },
    include: {
      addedBy: { select: { name: true } },
      removedBy: { select: { name: true } },
    },
    orderBy: { addedAt: "desc" },
  })

  return NextResponse.json(entries)
}

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req)
  if (!session || !["shift_lead", "owner"].includes(session.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const { fullName, idNumber, reason, notes } = await req.json()

  const entry = await prisma.dNREntry.create({
    data: {
      fullName,
      idNumber,
      reason,
      notes,
      addedById: session.userId,
    },
  })

  await logAudit("ADD_DNR", "dnr_entry", entry.id, session.userId, {
    fullName,
    reason,
  })

  return NextResponse.json(entry, { status: 201 })
}
