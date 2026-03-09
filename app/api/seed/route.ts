import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import bcrypt from "bcryptjs"

export async function POST(req: NextRequest) {
  // Only allow in development
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not allowed in production" }, { status: 403 })
  }

  // Create default users
  const users = [
    { username: "owner", password: "owner123", role: "owner", name: "Owner" },
    { username: "lead", password: "lead123", role: "shift_lead", name: "Shift Lead" },
    { username: "staff", password: "staff123", role: "staff", name: "Staff Member" },
  ]

  for (const u of users) {
    const existing = await prisma.user.findUnique({ where: { username: u.username } })
    if (!existing) {
      await prisma.user.create({
        data: {
          username: u.username,
          password: await bcrypt.hash(u.password, 10),
          role: u.role,
          name: u.name,
        },
      })
    }
  }

  // Create sample rooms
  const rooms = [
    { number: "101", bedType: "Single", maxOccupancy: 1, rate: 65, notes: null },
    { number: "102", bedType: "Double", maxOccupancy: 2, rate: 85 },
    { number: "103", bedType: "Queen", maxOccupancy: 2, rate: 95 },
    { number: "104", bedType: "Queen", maxOccupancy: 2, rate: 95, notes: "Room has noisy heater" },
    { number: "105", bedType: "King", maxOccupancy: 2, rate: 120 },
    { number: "201", bedType: "Twin", maxOccupancy: 2, rate: 80 },
    { number: "202", bedType: "Double", maxOccupancy: 2, rate: 85 },
    { number: "203", bedType: "King", maxOccupancy: 2, rate: 120 },
    { number: "204", bedType: "Queen", maxOccupancy: 2, rate: 95 },
    { number: "205", bedType: "Single", maxOccupancy: 1, rate: 65 },
  ]

  for (const r of rooms) {
    const existing = await prisma.room.findUnique({ where: { number: r.number } })
    if (!existing) {
      await prisma.room.create({ data: r as { number: string; bedType: string; maxOccupancy: number; rate: number; notes?: string | null } })
    }
  }

  // Create initial shift session
  const today = new Date().toISOString().split("T")[0]
  const existingShift = await prisma.shiftSession.findFirst({
    where: { shiftDate: today, status: "open" },
  })

  const ownerUser = await prisma.user.findUnique({ where: { username: "owner" } })

  if (!existingShift && ownerUser) {
    await prisma.shiftSession.create({
      data: {
        shiftNumber: 1,
        shiftDate: today,
        incomingStaffId: ownerUser.id,
        status: "open",
      },
    })
  }

  return NextResponse.json({
    success: true,
    message: "Database seeded with default users and rooms",
    credentials: {
      owner: { username: "owner", password: "owner123", pin: "1234" },
      shift_lead: { username: "lead", password: "lead123" },
      staff: { username: "staff", password: "staff123" },
    },
  })
}
