import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

const cookieStore = new Map<string, string>()

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = cookieStore.get(name)
      return value !== undefined ? { name, value } : undefined
    },
  }),
}))

describe("/api/admin/auth", () => {
  const originalEnv = { ...process.env }

  beforeEach(() => {
    cookieStore.clear()
    vi.resetModules()
    process.env.ADMIN_SECRET = "super-secret-admin-key"
    process.env.ADMIN_USERNAME = "ops-admin"
  })

  afterEach(() => {
    process.env = { ...originalEnv }
  })

  it("returns 503 when ADMIN_SECRET is not configured", async () => {
    delete process.env.ADMIN_SECRET
    delete process.env.NEXT_PUBLIC_ADMIN_SECRET
    const { POST } = await import("./route")
    const req = new Request("http://localhost/api/admin/auth", {
      method: "POST",
      body: JSON.stringify({ password: "anything" }),
    })
    const res = await POST(req)
    expect(res.status).toBe(503)
  })

  it("rejects invalid password with 401", async () => {
    const { POST } = await import("./route")
    const req = new Request("http://localhost/api/admin/auth", {
      method: "POST",
      body: JSON.stringify({ password: "wrong-password" }),
    })
    const res = await POST(req)
    expect(res.status).toBe(401)
  })

  it("issues an HttpOnly session cookie on valid password and verifies via GET", async () => {
    const { POST, GET, DELETE } = await import("./route")
    const req = new Request("http://localhost/api/admin/auth", {
      method: "POST",
      body: JSON.stringify({ password: "super-secret-admin-key" }),
    })
    const res = await POST(req)
    expect(res.status).toBe(200)
    const body = (await res.json()) as { authenticated: boolean; user: { username: string } }
    expect(body.authenticated).toBe(true)
    expect(body.user.username).toBe("ops-admin")

    const setCookie = res.cookies.get("sr_admin_session")
    expect(setCookie?.value).toBeTruthy()
    cookieStore.set("sr_admin_session", setCookie!.value)

    const getRes = await GET()
    expect(getRes.status).toBe(200)
    const getBody = (await getRes.json()) as { authenticated: boolean; user: { username: string } }
    expect(getBody.authenticated).toBe(true)
    expect(getBody.user.username).toBe("ops-admin")

    // Tampered cookie should fail verification
    cookieStore.set("sr_admin_session", `${setCookie!.value}tamper`)
    const tamperedRes = await GET()
    expect(tamperedRes.status).toBe(401)

    const delRes = await DELETE()
    expect(delRes.status).toBe(200)
  })
})
