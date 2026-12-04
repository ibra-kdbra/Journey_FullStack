import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

// Derived from every insert/patch in convex/*.tsx (and the earlier versions of
// those functions in git history), because Convex validates all existing
// documents against this schema when it is deployed.
export default defineSchema({
  teams: defineTable({
    teamName: v.string(),
    // Creator's email; team ownership is checked against it (authHelpers.ts).
    createdBy: v.string(),
  }).index("by_creator", ["createdBy"]),

  files: defineTable({
    fileName: v.string(),
    // Stored as the owning team's _id. Kept as v.string() (not v.id) because
    // that is how the function args and older documents declared it.
    teamId: v.string(),
    createdBy: v.string(),
    document: v.string(),
    whiteboard: v.string(),
    // `archieved` (sic) is the field the app reads and writes. Optional so
    // documents written before it existed still validate; the UI already
    // treats a missing value as "not archived".
    archieved: v.optional(v.boolean()),
    // Legacy spelling used by the very first version of createNewFile.
    // Optional and unused by current code; remove once no document has it.
    archive: v.optional(v.boolean()),
  }).index("by_team", ["teamId"]),

  user: defineTable({
    name: v.string(),
    email: v.string(),
    image: v.string(),
  }).index("by_email", ["email"]),
});
