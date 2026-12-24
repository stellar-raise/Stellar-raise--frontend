import crypto from "node:crypto"
import { NextResponse } from "next/server"
import {
  ADMIN_COOKIE_NAME,
  ADMIN_SESSION_TTL_SECONDS,
  getAuthenticatedAdmin,
  signAdminToken,
} from "@/lib/server/admin-auth"

function getConfiguredAdminSecret(): string {
  return process.env.ADMIN_SECRET || process.env.NEXT_PUBLIC_ADMIN_SECRET || ""
}

function getConfiguredAdminUsername(): string {
  return process.env.ADMIN_USERNAME || process.env.NEXT_PUBLIC_ADMIN_USERNAME || "admin"
}

export async function GET() {
  const user = await getAuthenticatedAdmin()
  if (!user) {
    return NextResponse.json({ authenticated: false }, { status: 401 })
  }
  return NextResponse.json({ authenticated: true, user })
}

export async function POST(request: Request) {
  const secret = getConfiguredAdminSecret()
  if (!secret) {
    return NextResponse.json(
      { error: "Admin authentication is not configured on the server (set ADMIN_SECRET)." },
      { status: 503 }
    )
  }

  let body: { password?: unknown }
  try {
    body = (await request.json()) as { password?: unknown }
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 })
  }

  if (typeof body.password !== "string" || body.password.length === 0) {
    return NextResponse.json({ error: "Password is required" }, { status: 400 })
  }

  const inputDigest = crypto.createHash("sha256").update(body.password).digest()
  const secretDigest = crypto.createHash("sha256").update(secret).digest()
  if (!crypto.timingSafeEqual(inputDigest, secretDigest)) {
    return NextResponse.json({ error: "Invalid admin credentials" }, { status: 401 })
  }

  const user = {
    id: crypto.randomUUID(),
    username: getConfiguredAdminUsername(),
    role: "superadmin" as const,
  }
  const exp = Math.floor(Date.now() / 1000) + ADMIN_SESSION_TTL_SECONDS
  const token = signAdminToken({ ...user, exp })

  const response = NextResponse.json({ authenticated: true, user })
  response.cookies.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ADMIN_SESSION_TTL_SECONDS,
  })
  return response
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true })
  response.cookies.delete(ADMIN_COOKIE_NAME)
  return response
}
