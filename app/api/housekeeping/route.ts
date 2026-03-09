import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getSessionFromRequest } from "@/lib/auth"
import { logAudit } from "@/lib/audit"

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req)
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const date = searchParams.get("date") || new Date().toISOString().split("T")[0]

  const tasks = await prisma.housekeepingTask.findMany({
    where: { taskDate: date },
    include: {
      room: true,
      updatedBy: { select: { name: true } },
    },
    orderBy: { room: { number: "asc" } },
  })

  return NextResponse.json(tasks)
}

export async function PATCH(req: NextRequest) {
  const session = await getSessionFromRequest(req)
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { taskId, status } = await req.json()

  const task = await prisma.housekeepingTask.update({
    where: { id: taskId },
    data: {
      status,
      updatedById: session.userId,
    },
    include: { room: true },
  })

  // If inspected, mark room as available
  if (status === "inspected") {
    await prisma.room.update({
      where: { id: task.roomId },
      data: { status: "available" },
    })
  } else if (status === "in_progress") {
    await prisma.room.update({
      where: { id: task.roomId },
      data: { status: "cleaning" },
    })
  }

  await logAudit("HOUSEKEEPING_UPDATE", "housekeeping_task", taskId, session.userId, {
    status,
    roomNumber: task.room.number,
  })

  return NextResponse.json(task)
}
