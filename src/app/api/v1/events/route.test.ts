import { NextRequest } from "next/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { dbMock, discordMock } = vi.hoisted(() => ({
  dbMock: {
    user: { findUnique: vi.fn() },
    quota: { upsert: vi.fn(), updateMany: vi.fn() },
    event: { create: vi.fn(), update: vi.fn() },
  },
  discordMock: { createDM: vi.fn(), sendEmbed: vi.fn() },
}))

vi.mock("@/db", () => ({ db: dbMock }))
vi.mock("@/lib/discord-client", () => ({
  DiscordClient: vi.fn(() => discordMock),
}))

import { POST } from "./route"

const USER = {
  id: "user_1",
  plan: "FREE",
  discordId: "discord_1",
  EventCategories: [
    { id: "cat_1", name: "signup", emoji: "", color: 0x123456 },
  ],
}

function makeRequest(body: unknown, headers: Record<string, string> = { Authorization: "Bearer key_1" }) {
  return new NextRequest("http://localhost/api/v1/events", {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  })
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {})
  vi.spyOn(console, "log").mockImplementation(() => {})
  dbMock.user.findUnique.mockResolvedValue(USER)
  dbMock.quota.upsert.mockResolvedValue({})
  dbMock.quota.updateMany.mockResolvedValue({ count: 1 })
  dbMock.event.create.mockResolvedValue({ id: "evt_1" })
  dbMock.event.update.mockResolvedValue({})
  discordMock.createDM.mockResolvedValue({ id: "dm_1" })
  discordMock.sendEmbed.mockResolvedValue({})
})

describe("POST /api/v1/events authentication", () => {
  it("returns 401 without an Authorization header", async () => {
    const res = await POST(makeRequest({ category: "signup" }, {}))
    expect(res.status).toBe(401)
    expect(dbMock.user.findUnique).not.toHaveBeenCalled()
  })

  it("returns 401 for a non-Bearer header", async () => {
    const res = await POST(makeRequest({ category: "signup" }, { Authorization: "Basic abc" }))
    expect(res.status).toBe(401)
  })

  it("returns 401 for an empty Bearer key", async () => {
    const res = await POST(makeRequest({ category: "signup" }, { Authorization: "Bearer " }))
    expect(res.status).toBe(401)
    expect(dbMock.user.findUnique).not.toHaveBeenCalled()
  })

  it("returns 401 for an unknown API key", async () => {
    dbMock.user.findUnique.mockResolvedValue(null)
    const res = await POST(makeRequest({ category: "signup" }))
    expect(res.status).toBe(401)
  })

  it("returns 403 when the user has no Discord ID", async () => {
    dbMock.user.findUnique.mockResolvedValue({ ...USER, discordId: null })
    const res = await POST(makeRequest({ category: "signup" }))
    expect(res.status).toBe(403)
  })
})

describe("POST /api/v1/events validation", () => {
  it("returns 400 for a malformed JSON body without touching quota", async () => {
    const res = await POST(makeRequest("{not json"))
    expect(res.status).toBe(400)
    expect(dbMock.quota.updateMany).not.toHaveBeenCalled()
    expect(discordMock.createDM).not.toHaveBeenCalled()
  })

  it("returns 422 for an invalid category name", async () => {
    const res = await POST(makeRequest({ category: "bad name!" }))
    expect(res.status).toBe(422)
    expect(dbMock.quota.updateMany).not.toHaveBeenCalled()
  })

  it("returns 422 for unknown properties (strict schema)", async () => {
    const res = await POST(makeRequest({ category: "signup", extra: 1 }))
    expect(res.status).toBe(422)
  })

  it("returns 404 for a category the user does not own", async () => {
    const res = await POST(makeRequest({ category: "other" }))
    expect(res.status).toBe(404)
    expect(dbMock.quota.updateMany).not.toHaveBeenCalled()
  })
})

describe("POST /api/v1/events quota and delivery", () => {
  it("delivers the event and marks it DELIVERED", async () => {
    const res = await POST(makeRequest({ category: "signup", fields: { plan: "pro" } }))
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ eventId: "evt_1" })
    expect(discordMock.sendEmbed).toHaveBeenCalledWith("dm_1", expect.objectContaining({
      fields: [{ name: "plan", value: "pro", inline: true }],
    }))
    expect(dbMock.event.update).toHaveBeenCalledWith({
      where: { id: "evt_1" },
      data: { deliveryStatus: "DELIVERED" },
    })
  })

  it("reserves quota atomically with a count < limit condition", async () => {
    await POST(makeRequest({ category: "signup" }))
    const reserve = dbMock.quota.updateMany.mock.calls[0][0]
    expect(reserve.where.count).toEqual({ lt: 100 })
    expect(reserve.data).toEqual({ count: { increment: 1 } })
  })

  it("uses the PRO limit for PRO users", async () => {
    dbMock.user.findUnique.mockResolvedValue({ ...USER, plan: "PRO" })
    await POST(makeRequest({ category: "signup" }))
    expect(dbMock.quota.updateMany.mock.calls[0][0].where.count).toEqual({ lt: 1000 })
  })

  it("returns 429 and sends nothing when the quota is exhausted", async () => {
    dbMock.quota.updateMany.mockResolvedValue({ count: 0 })
    const res = await POST(makeRequest({ category: "signup" }))
    expect(res.status).toBe(429)
    expect(discordMock.createDM).not.toHaveBeenCalled()
    expect(dbMock.event.create).not.toHaveBeenCalled()
  })

  it("releases the quota when creating the DM channel fails", async () => {
    discordMock.createDM.mockRejectedValue(new Error("discord down"))
    const res = await POST(makeRequest({ category: "signup" }))
    expect(res.status).toBe(500)
    expect(dbMock.quota.updateMany).toHaveBeenCalledTimes(2)
    expect(dbMock.quota.updateMany.mock.calls[1][0].data).toEqual({ count: { decrement: 1 } })
    expect(dbMock.event.create).not.toHaveBeenCalled()
  })

  it("marks the event FAILED and releases quota when sending fails", async () => {
    discordMock.sendEmbed.mockRejectedValue(new Error("send failed"))
    const res = await POST(makeRequest({ category: "signup" }))
    expect(res.status).toBe(500)
    expect(await res.json()).toMatchObject({ eventId: "evt_1" })
    expect(dbMock.event.update).toHaveBeenCalledWith({
      where: { id: "evt_1" },
      data: { deliveryStatus: "FAILED" },
    })
    expect(dbMock.event.update).not.toHaveBeenCalledWith(
      expect.objectContaining({ data: { deliveryStatus: "DELIVERED" } })
    )
    expect(dbMock.quota.updateMany.mock.calls[1][0].data).toEqual({ count: { decrement: 1 } })
  })
})
