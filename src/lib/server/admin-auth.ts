import crypto from "node:crypto"
import { cookies } from "next/headers"

export const ADMIN_COOKIE_NAME = "sr_admin_session"
export const ADMIN_SESSION_TTL_SECONDS = 60 * 60 * 4 // 4 hours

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

export interface AdminSessionUser {
  id: string
  username: string
  role: "admin" | "superadmin"
}

export function signAdminToken(
  payload: AdminSessionUser & { exp: number }
): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url")
  const sig = crypto.createHmac("sha256", SIGNING_SECRET).update(encoded).digest("base64url")
  return `${encoded}.${sig}`
}

export function verifyAdminToken(token: string | undefined): AdminSessionUser | null {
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
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as Partial<
      AdminSessionUser & { exp: number }
    >
    if (!parsed.id || !parsed.username || !parsed.role || !parsed.exp) return null
    if (Date.now() > parsed.exp * 1000) return null
    return { id: parsed.id, username: parsed.username, role: parsed.role }
  } catch {
    return null
  }
}

export async function getAuthenticatedAdmin(): Promise<AdminSessionUser | null> {
  const jar = await cookies()
  return verifyAdminToken(jar.get(ADMIN_COOKIE_NAME)?.value)
}
