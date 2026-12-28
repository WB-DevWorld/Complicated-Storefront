import { createHash } from "node:crypto"
import { readdir, readFile, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { z } from "zod"
import { NEWS, type News } from "./notice"

/**
 * Emails that the shop still has to hand to the back end. Medusa asks only three times within seconds, and nobody asks
 * again for a customer who came back from paying. So the shop notes what it owes before it tries, and asks again by
 * itself until it is done or too old. The notes stand beside the marks (once.ts) and outlive a restart in the same way.
 * A note names the order in Medusa, and nothing of the customer. Without the folder the notes are in memory.
 */
const owedSchema = z.object({ shop: z.string(), id: z.string(), /** The goods that stand ready. Without it, the email is about the order itself. */ parcel: z.string().optional(), /** What happened to an order that was placed before. */ news: z.object({ kind: z.enum(NEWS), about: z.string(), tracking: z.array(z.object({ number: z.string().nullish(), url: z.string().nullish() })).optional() }).optional(), /** The sales channel that Medusa's notice named; "customer" is somebody back from paying. */ from: z.union([z.literal("customer"), z.object({ channel: z.string().nullish() })]), /** When it was first asked for. */ at: z.number() })
export type Owed = z.infer<typeof owedSchema>
/** Which of the order's emails it is. Never changes: notes and marks of an older release are found by it. */
type Which = { id: string; parcel?: string; news?: Pick<News, "kind" | "about"> }
export const keyOf = ({ id, parcel, news }: Which) => (news ? `${id}|${news.kind}|${news.about}` : parcel ? `${id}|ready|${parcel}` : id)
export const kindOf = ({ parcel, news }: Which) => news?.kind ?? (parcel ? "ready" : undefined)
/** The same as the back end's (LATE_HOURS in backend/src/messages/sending.ts), which counts from `at` too. */
export const LATE = 12 * 3_600_000
/** In one round, and how many may fail there for one shop: a shop whose Medusa is away must not hold up the others. */
const AT_ONCE = 100, FAULTS = 2, END = ".owed"
const memory = ((globalThis as { __orderEmailsOwed?: Map<string, Owed> }).__orderEmailsOwed ??= new Map())
const nameOf = (o: Which & { shop: string }) => createHash("sha256").update(`${o.shop}|${o.id}|${o.news ? keyOf(o) : (o.parcel ?? "")}`).digest("hex") + END

/** Notes it, unless it is noted already: then the first time counts. */
export async function owe(o: Owed, folder = process.env.ORDER_EMAIL_MARKS): Promise<Owed> {
  const name = nameOf(o)
  if (!folder) { if (!memory.has(name)) memory.set(name, o); return memory.get(name)! }
  try { await writeFile(join(folder, name), JSON.stringify(o), { flag: "wx", flush: true }); return o } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error
    return (await read(folder, name)) ?? o
  }
}
export async function settle(o: Which & { shop: string }, folder = process.env.ORDER_EMAIL_MARKS) {
  if (folder) await rm(join(folder, nameOf(o)), { force: true }); else memory.delete(nameOf(o))
}
/** Null for a note that is gone, or that a machine that went down left half written. */
async function read(folder: string, name: string) {
  try { return owedSchema.parse(JSON.parse(await readFile(join(folder, name), "utf8"))) } catch { return null }
}
export async function allOwed(folder = process.env.ORDER_EMAIL_MARKS): Promise<Owed[]> {
  if (!folder) return [...memory.values()]
  const names = (await readdir(folder)).filter((n) => n.endsWith(END))
  return (await Promise.all(names.map((n) => read(folder, n)))).flatMap((o) => o ?? [])
}

/** Tries what is owed once more. `again` says whether it is settled now. After two that fail, the rest of that shop waits for the next round. */
export async function owedRound(again: (o: Owed) => Promise<boolean>, now = Date.now()) {
  const faults = new Map<string, number>(); let tried = 0
  // In no order, so that one that never works doesn't stand before the others each time.
  for (const { o } of (await allOwed()).map((o) => ({ o, by: Math.random() })).sort((a, b) => a.by - b.by)) {
    if (now - o.at > LATE) {
      await settle(o); console.error(JSON.stringify({ event: "order_email_too_old", storefront: o.shop, order: o.id, kind: kindOf(o) }))
      continue
    }
    if (tried >= AT_ONCE || (faults.get(o.shop) ?? 0) >= FAULTS) continue
    tried++
    if (!(await again(o))) faults.set(o.shop, (faults.get(o.shop) ?? 0) + 1)
  }
}
/** Every ORDER_EMAILS_AGAIN_SECONDS, a minute if nothing is said. */
export function followOwed() {
  const every = Math.max(1, Number(process.env.ORDER_EMAILS_AGAIN_SECONDS) || 60) * 1000
  const round = async () => { const { owedAgain } = await import("./tell"); await owedRound(owedAgain) }
  const next = () => void setTimeout(() => void round().catch((error: Error) => console.error(JSON.stringify({ event: "order_emails_owed_failed", reason: (error as { code?: string }).code ?? error.name }))).finally(next), every).unref()
  next()
}
