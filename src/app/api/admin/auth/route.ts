import crypto from "node:crypto"
import { cookies } from "next/headers"
import { NextResponse } from "next/server"

const ADMIN_COOKIE_NAME = "sr_admin_session"
const SESSION_TTL_SECONDS = 60 * 60 * 4 // 4 hours

function getSigningSecret(): string {
  const configured = process.env.ADMIN_SESSION_SECRET || process.env.OWNER_SESSION_SECRET
  if (configured && configured.trim().length > 0) {
    return configured
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("ADMIN_SESSION_SECRET (or OWNER_SESSION_SECRET) must be set in production.")
  }
  return crypto.createHash("sha256").update(`dev-admin-session-${process.pid}`).digest("hex")
}

const SIGNING_SECRET = getSigningSecret()

function getConfiguredAdminSecret(): string {
  return process.env.ADMIN_SECRET || process.env.NEXT_PUBLIC_ADMIN_SECRET || ""
}

function getConfiguredAdminUsername(): string {
  return process.env.ADMIN_USERNAME || process.env.NEXT_PUBLIC_ADMIN_USERNAME || "admin"
}

function signToken(payload: { id: string; username: string; role: "admin" | "superadmin"; exp: number }): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url")
  const sig = crypto.createHmac("sha256", SIGNING_SECRET).update(encoded).digest("base64url")
  return `${encoded}.${sig}`
}

function verifyToken(token: string | undefined): { id: string; username: string; role: "admin" | "superadmin" } | null {
  if (!token) return null
  const [encoded, sig] = token.split(".")
  if (!encoded || !sig) return null
  const expectedSig = crypto.createHmac("sha256", SIGNING_SECRET).update(encoded).digest("base64url")
  const sigBuf = Buffer.from(sig)
  const expectedBuf = Buffer.from(expectedSig)
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as {
      id?: string
      username?: string
      role?: "admin" | "superadmin"
      exp?: number
    }
    if (!parsed.id || !parsed.username || !parsed.role || !parsed.exp) return null
    if (Date.now() > parsed.exp * 1000) return null
    return { id: parsed.id, username: parsed.username, role: parsed.role }
  } catch {
    return null
  }
}

export async function GET() {
  const jar = await cookies()
  const user = verifyToken(jar.get(ADMIN_COOKIE_NAME)?.value)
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
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS
  const token = signToken({ ...user, exp })

  const response = NextResponse.json({ authenticated: true, user })
  response.cookies.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  })
  return response
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true })
  response.cookies.delete(ADMIN_COOKIE_NAME)
  return response
}
