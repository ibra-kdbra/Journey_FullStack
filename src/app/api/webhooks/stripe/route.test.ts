import { beforeEach, afterEach, describe, expect, it, vi } from "vitest"

const { dbMock, stripeMock, headerStore } = vi.hoisted(() => ({
  dbMock: { user: { updateMany: vi.fn() } },
  stripeMock: { webhooks: { constructEvent: vi.fn() } },
  headerStore: { signature: "sig" as string | null },
}))

vi.mock("@/db", () => ({ db: dbMock }))
vi.mock("@/lib/stripe", () => ({ stripe: stripeMock }))
vi.mock("next/headers", () => ({
  headers: () => ({ get: () => headerStore.signature }),
}))

import { POST } from "./route"

const req = () =>
  new Request("http://localhost/api/webhooks/stripe", { method: "POST", body: "{}" })

beforeEach(() => {
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_test")
  vi.spyOn(console, "error").mockImplementation(() => {})
  headerStore.signature = "sig"
  dbMock.user.updateMany.mockResolvedValue({ count: 1 })
})

afterEach(() => vi.unstubAllEnvs())

describe("POST /api/webhooks/stripe", () => {
  it("returns 500 when the webhook secret is not configured", async () => {
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "")
    expect((await POST(req())).status).toBe(500)
  })

  it("returns 400 without a signature header", async () => {
    headerStore.signature = null
    expect((await POST(req())).status).toBe(400)
    expect(stripeMock.webhooks.constructEvent).not.toHaveBeenCalled()
  })

  it("returns 400 when signature verification fails", async () => {
    stripeMock.webhooks.constructEvent.mockImplementation(() => {
      throw new Error("bad signature")
    })
    expect((await POST(req())).status).toBe(400)
    expect(dbMock.user.updateMany).not.toHaveBeenCalled()
  })

  it("returns 400 when checkout metadata has no userId", async () => {
    stripeMock.webhooks.constructEvent.mockReturnValue({
      type: "checkout.session.completed",
      data: { object: { metadata: {} } },
    })
    expect((await POST(req())).status).toBe(400)
  })

  it("upgrades the user to PRO idempotently on checkout completion", async () => {
    stripeMock.webhooks.constructEvent.mockReturnValue({
      type: "checkout.session.completed",
      data: { object: { metadata: { userId: "user_1" } } },
    })
    expect((await POST(req())).status).toBe(200)
    expect(dbMock.user.updateMany).toHaveBeenCalledWith({
      where: { id: "user_1", plan: { not: "PRO" } },
      data: { plan: "PRO" },
    })
  })

  it("ignores unrelated event types", async () => {
    stripeMock.webhooks.constructEvent.mockReturnValue({ type: "invoice.paid", data: { object: {} } })
    expect((await POST(req())).status).toBe(200)
    expect(dbMock.user.updateMany).not.toHaveBeenCalled()
  })
})
