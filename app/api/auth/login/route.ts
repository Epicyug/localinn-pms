import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { createSession } from "@/lib/auth"
import bcrypt from "bcryptjs"

export async function POST(req: NextRequest) {
  try {
    const { username, password } = await req.json()

    const user = await prisma.user.findUnique({ where: { username } })
    if (!user || !user.active) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 })
    }

    const valid = await bcrypt.compare(password, user.password)
    if (!valid) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 })
    }

    const token = await createSession({
      userId: user.id,
      role: user.role as "staff" | "shift_lead" | "owner",
      name: user.name,
    })

    const res = NextResponse.json({
      success: true,
      user: { id: user.id, name: user.name, role: user.role },
    })

    res.cookies.set("localinn_session", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 12, // 12 hours
      path: "/",
    })

    return res
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
