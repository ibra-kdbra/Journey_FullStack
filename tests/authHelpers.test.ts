import { describe, expect, it } from "vitest";
import { getAccessibleFile, getOwnedTeam, requireIdentity } from "@/convex/authHelpers";

type Doc = Record<string, unknown> & { _id: string };

// Minimal stand-in for the parts of Convex's ctx used by authHelpers.
function makeCtx(opts: { identity?: { email?: string } | null; docs?: Doc[] }) {
  const docs = new Map((opts.docs ?? []).map((d) => [d._id, d]));
  return {
    auth: { getUserIdentity: async () => opts.identity ?? null },
    db: {
      // Convex ids are opaque strings; treat unknown ids as invalid like normalizeId does.
      normalizeId: (_table: string, id: string) => (docs.has(id) ? id : null),
      get: async (id: string) => docs.get(id) ?? null,
    },
  } as never;
}

describe("requireIdentity", () => {
  it("returns the verified email", async () => {
    const ctx = makeCtx({ identity: { email: "a@x.com" } });
    expect((await requireIdentity(ctx)).email).toBe("a@x.com");
  });

  it("throws when unauthenticated", async () => {
    await expect(requireIdentity(makeCtx({ identity: null }))).rejects.toThrow("Unauthenticated");
  });

  it("throws when the identity has no email", async () => {
    await expect(requireIdentity(makeCtx({ identity: {} }))).rejects.toThrow("Unauthenticated");
  });
});

describe("getOwnedTeam", () => {
  const docs: Doc[] = [{ _id: "t1", teamName: "T", createdBy: "owner@x.com" }];

  it("returns the team for its owner", async () => {
    const team = await getOwnedTeam(makeCtx({ docs }), "t1", "owner@x.com");
    expect(team?._id).toBe("t1");
  });

  it("returns null for another user (existence is not leaked)", async () => {
    expect(await getOwnedTeam(makeCtx({ docs }), "t1", "evil@x.com")).toBeNull();
  });

  it("returns null for an unknown or malformed id", async () => {
    expect(await getOwnedTeam(makeCtx({ docs }), "nope", "owner@x.com")).toBeNull();
  });
});

describe("getAccessibleFile", () => {
  const docs: Doc[] = [
    { _id: "t1", teamName: "T", createdBy: "owner@x.com" },
    { _id: "f1", teamId: "t1", fileName: "F" },
    { _id: "f2", teamId: "missing", fileName: "orphan" },
  ];

  it("returns the file when the caller owns its team", async () => {
    const file = await getAccessibleFile(makeCtx({ docs }), "f1" as never, "owner@x.com");
    expect(file?._id).toBe("f1");
  });

  it("returns null when the caller does not own the team", async () => {
    expect(await getAccessibleFile(makeCtx({ docs }), "f1" as never, "evil@x.com")).toBeNull();
  });

  it("returns null for a missing file or a file whose team is gone", async () => {
    expect(await getAccessibleFile(makeCtx({ docs }), "zzz" as never, "owner@x.com")).toBeNull();
    expect(await getAccessibleFile(makeCtx({ docs }), "f2" as never, "owner@x.com")).toBeNull();
  });
});
