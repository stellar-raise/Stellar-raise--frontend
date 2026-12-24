import { describe, it, expect, vi, beforeEach } from "vitest"

const cookieStore = new Map<string, string>()

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = cookieStore.get(name)
      return value !== undefined ? { name, value } : undefined
    },
  }),
}))

describe("/api/admin/moderation", () => {
  beforeEach(() => {
    cookieStore.clear()
  })

  it("rejects unauthenticated GET and POST with 401", async () => {
    const { GET, POST } = await import("./route")
    const getRes = await GET(new Request("http://localhost/api/admin/moderation"))
    expect(getRes.status).toBe(401)

    const postRes = await POST(
      new Request("http://localhost/api/admin/moderation", {
        method: "POST",
        body: JSON.stringify({ campaignId: "c1", action: "suspend" }),
      })
    )
    expect(postRes.status).toBe(401)
  })

  it("persists suspend and unsuspend actions and exposes public suspendedIds", async () => {
    const { signAdminToken, ADMIN_COOKIE_NAME } = await import("@/lib/server/admin-auth")
    const token = signAdminToken({
      id: "admin-1",
      username: "ops",
      role: "superadmin",
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
    cookieStore.set(ADMIN_COOKIE_NAME, token)

    const { GET, POST } = await import("./route")
    const suspendRes = await POST(
      new Request("http://localhost/api/admin/moderation", {
        method: "POST",
        body: JSON.stringify({
          campaignId: "C123",
          campaignTitle: "Test Campaign",
          action: "suspend",
          reason: "Policy violation",
        }),
      })
    )
    expect(suspendRes.status).toBe(200)

    const pubRes = await GET(new Request("http://localhost/api/admin/moderation?public=1"))
    expect(pubRes.status).toBe(200)
    const pubBody = (await pubRes.json()) as { suspendedIds: string[] }
    expect(pubBody.suspendedIds).toContain("C123")

    const unsuspendRes = await POST(
      new Request("http://localhost/api/admin/moderation", {
        method: "POST",
        body: JSON.stringify({ campaignId: "C123", action: "unsuspend" }),
      })
    )
    expect(unsuspendRes.status).toBe(200)

    const pubResAfter = await GET(new Request("http://localhost/api/admin/moderation?public=1"))
    const pubBodyAfter = (await pubResAfter.json()) as { suspendedIds: string[] }
    expect(pubBodyAfter.suspendedIds).not.toContain("C123")
  })
})
