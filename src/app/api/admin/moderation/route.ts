import crypto from "node:crypto"
import { NextResponse } from "next/server"
import { getAuthenticatedAdmin } from "@/lib/server/admin-auth"
import type { AuditEntry, CampaignModeration } from "@/lib/admin"

const moderationStore = new Map<string, CampaignModeration>()
const auditStore: AuditEntry[] = []

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  if (searchParams.get("public") === "1") {
    const suspendedIds = Array.from(moderationStore.values())
      .filter((m) => m.status === "suspended")
      .map((m) => m.campaignId)
    return NextResponse.json({ suspendedIds })
  }

  const admin = await getAuthenticatedAdmin()
  if (!admin) {
    return NextResponse.json({ error: "Admin authentication required." }, { status: 401 })
  }

  return NextResponse.json({
    records: Array.from(moderationStore.values()),
    auditLog: auditStore.slice(0, 200),
  })
}

export async function POST(request: Request) {
  const admin = await getAuthenticatedAdmin()
  if (!admin) {
    return NextResponse.json({ error: "Admin authentication required." }, { status: 401 })
  }

  let body: {
    campaignId?: unknown
    campaignTitle?: unknown
    action?: unknown
    reason?: unknown
    note?: unknown
  }
  try {
    body = (await request.json()) as typeof body
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 })
  }

  if (typeof body.campaignId !== "string" || !body.campaignId.trim()) {
    return NextResponse.json({ error: "campaignId is required." }, { status: 400 })
  }

  const campaignId = body.campaignId.trim()
  const campaignTitle =
    typeof body.campaignTitle === "string" && body.campaignTitle.trim()
      ? body.campaignTitle.trim()
      : campaignId
  const now = new Date().toISOString()

  const existing: CampaignModeration = moderationStore.get(campaignId) ?? {
    id: crypto.randomUUID(),
    campaignId,
    campaignTitle,
    status: "active",
    flagCount: 0,
    flaggedBy: [],
    annotations: [],
    createdAt: now,
    updatedAt: now,
  }

  const action = body.action
  if (action === "suspend") {
    existing.status = "suspended"
    existing.suspendedAt = now
    existing.suspendedBy = admin.username
    existing.suspensionReason =
      typeof body.reason === "string" ? body.reason : "Suspended by moderator"
    auditStore.unshift({
      id: crypto.randomUUID(),
      timestamp: now,
      action: "campaign.suspend",
      adminId: admin.id,
      adminName: admin.username,
      targetId: campaignId,
      targetType: "campaign",
      details: `Suspended "${campaignTitle}": ${existing.suspensionReason}`,
    })
  } else if (action === "unsuspend") {
    existing.status = "active"
    existing.suspendedAt = undefined
    existing.suspendedBy = undefined
    existing.suspensionReason = undefined
    auditStore.unshift({
      id: crypto.randomUUID(),
      timestamp: now,
      action: "campaign.unsuspend",
      adminId: admin.id,
      adminName: admin.username,
      targetId: campaignId,
      targetType: "campaign",
      details: `Reinstated "${campaignTitle}"`,
    })
  } else if (action === "flag") {
    existing.status = "flagged"
    existing.flagCount += 1
    existing.flaggedBy.push(admin.username)
    auditStore.unshift({
      id: crypto.randomUUID(),
      timestamp: now,
      action: "campaign.flag",
      adminId: admin.id,
      adminName: admin.username,
      targetId: campaignId,
      targetType: "campaign",
      details: `Flagged "${campaignTitle}"`,
    })
  } else if (action === "annotate") {
    if (typeof body.note !== "string" || !body.note.trim()) {
      return NextResponse.json({ error: "note is required for annotate." }, { status: 400 })
    }
    existing.annotations.push({
      id: crypto.randomUUID(),
      adminId: admin.id,
      adminName: admin.username,
      note: body.note.trim(),
      createdAt: now,
    })
    auditStore.unshift({
      id: crypto.randomUUID(),
      timestamp: now,
      action: "campaign.annotate",
      adminId: admin.id,
      adminName: admin.username,
      targetId: campaignId,
      targetType: "campaign",
      details: `Annotated "${campaignTitle}"`,
    })
  } else {
    return NextResponse.json({ error: "Unsupported moderation action." }, { status: 400 })
  }

  existing.updatedAt = now
  moderationStore.set(campaignId, existing)

  return NextResponse.json({ record: existing })
}
