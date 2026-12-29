import { z } from "zod"

/**
 * Job lists: "paint a room", and everything it takes. A job is data in the shop's record, so another one, such as
 * tiling a floor, needs no code. Left out, the shop has no such page. How it works: docs/architecture/JOB-LISTS.md.
 */
const words = (max: number) => z.partialRecord(z.enum(["en", "fr"]), z.string().trim().min(1).max(max))
/** Part of a web address. */
const name = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(60)

/** What the page can ask besides length and width. Without `walls` the job is about a floor. */
export const ASKS = ["walls", "openings", "ceiling", "coats"] as const
export const SURFACES = ["walls", "ceiling", "both", "floor"] as const
export type Surface = (typeof SURFACES)[number]
/** What amounts are counted in. */
export const JOB_UNITS = ["L", "kg", "m²"] as const
export type JobUnit = (typeof JOB_UNITS)[number]
/** So far one litre of paint goes when neither the product nor the shop says so. The sources are in JOB-LISTS.md. */
export const COVERS = 10

const part = z.object({
  /** Its name in the page's address. */
  name, title: words(80),
  /** One line of advice, such as when it isn't needed. */
  note: words(240).default({}),
  /** In the list from the start. Otherwise the customer adds it. */
  usual: z.boolean().default(true),
  /** Which products can do it. The ones named by code (the PIM's, or a kind's own) are offered first, in this order. */
  from: z.object({
    codes: z.array(z.string().trim().min(1).max(100)).max(30).default([]),
    /** The last part of a category's address. What is below it counts too. */
    categories: z.array(z.string().regex(/^[^\s/?#]+$/).max(200)).max(20).default([]),
    /** Of those categories, only products with one of these values. `code` is the PIM's code of the fact. */
    having: z.array(z.object({ code: z.string().min(1).max(100), values: z.array(z.string().min(1).max(200)).min(1).max(30) })).max(5).default([]),
  }).refine((f) => f.codes.length + f.categories.length > 0, "name a category or a product code"),
  amount: z.discriminatedUnion("by", [
    /** By the area. `covers`: so many m² for one unit and one coat, used only when the product doesn't say. `coats`: left out, as many as the customer wants. */
    z.object({ by: z.literal("area"), of: z.enum(SURFACES), unit: z.enum(JOB_UNITS).default("L"), covers: z.number().positive().max(1000).optional(), coats: z.int().min(1).max(10).optional() })
      .refine((a) => a.unit !== "kg" || a.covers !== undefined, "say how many m² one kg covers"),
    /** So many pieces, or so many for every `every` m². */
    z.object({ by: z.literal("pieces"), count: z.int().min(1).max(100).default(1), every: z.number().positive().max(10_000).optional(), of: z.enum(SURFACES).default("walls") }),
  ]),
})

const job = z.object({
  name, title: words(80), description: words(300).default({}), intro: words(600).default({}),
  asks: z.array(z.enum(ASKS)).default([...ASKS]),
  coats: z.object({ usual: z.int().min(1).max(10).default(2), most: z.int().min(1).max(10).default(4) }).prefault({}).refine((c) => c.usual <= c.most, "the usual number of coats is above the most"),
  /** What the page takes for granted, and says so. In m², and in percent. */
  assume: z.object({ door: z.number().min(0).max(20).default(1.9), window: z.number().min(0).max(20).default(1.4), spare: z.number().min(0).max(50).default(10) }).prefault({}),
  parts: z.array(part).min(1).max(20),
}).superRefine((j, ctx) => {
  const names = j.parts.map((p) => p.name)
  for (const n of new Set(names.filter((x, i) => names.indexOf(x) !== i))) ctx.addIssue({ code: "custom", message: `Two parts of ${j.name} are called ${n}` })
  if (!j.asks.includes("walls") && j.parts.some((p) => p.amount.of !== "floor" && !(p.amount.by === "pieces" && !p.amount.every))) ctx.addIssue({ code: "custom", message: `${j.name} doesn't ask about walls, so its amounts must go by the floor` })
})
export type Job = z.infer<typeof job>
export type JobPart = Job["parts"][number]

export const jobSettings = z.array(job).max(20).default([]).superRefine((all, ctx) => {
  const names = all.map((j) => j.name)
  for (const n of new Set(names.filter((x, i) => names.indexOf(x) !== i))) ctx.addIssue({ code: "custom", message: `Two jobs are called ${n}` })
})
