import { NextRequest, NextResponse } from "next/server"
import { getSessionFromRequest } from "./lib/auth"

const PUBLIC_PATHS = ["/login", "/api/auth/login", "/api/seed"]

export async function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname

  // Allow public paths
  if (PUBLIC_PATHS.some((p) => path.startsWith(p))) {
    return NextResponse.next()
  }

  // Skip API routes that are not protected (only auth routes are public)
  const session = await getSessionFromRequest(req)

  if (!session) {
    if (path.startsWith("/api/")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    return NextResponse.redirect(new URL("/login", req.url))
  }

  // Owner-only routes
  const ownerOnlyPaths = ["/reports", "/api/reports"]
  if (ownerOnlyPaths.some((p) => path.startsWith(p)) && session.role !== "owner") {
    if (path.startsWith("/api/")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    return NextResponse.redirect(new URL("/rooms", req.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
}
