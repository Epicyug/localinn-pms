import { SignJWT, jwtVerify } from "jose"
import { cookies } from "next/headers"
import { NextRequest } from "next/server"

const SECRET = new TextEncoder().encode(
  process.env.NEXTAUTH_SECRET || "localinn-secret-key"
)

export interface Session {
  userId: string
  role: "staff" | "shift_lead" | "owner"
  name: string
}

export async function createSession(session: Session): Promise<string> {
  return new SignJWT({ ...session })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("12h")
    .sign(SECRET)
}

export async function getSession(): Promise<Session | null> {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get("localinn_session")?.value
    if (!token) return null
    const { payload } = await jwtVerify(token, SECRET)
    return payload as unknown as Session
  } catch {
    return null
  }
}

export async function getSessionFromRequest(
  req: NextRequest
): Promise<Session | null> {
  try {
    const token = req.cookies.get("localinn_session")?.value
    if (!token) return null
    const { payload } = await jwtVerify(token, SECRET)
    return payload as unknown as Session
  } catch {
    return null
  }
}

export function requireRole(
  session: Session | null,
  ...roles: string[]
): boolean {
  if (!session) return false
  return roles.includes(session.role)
}
