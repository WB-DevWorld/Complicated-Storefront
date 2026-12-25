import { sql } from "@payloadcms/db-postgres"
import type { PayloadRequest } from "payload"
import { refuse } from "./access"
import { fromOurPage } from "./auth"
import { withRights } from "./rights"

/** What a page of ours sent, as JSON. Another website, or a form on one, is refused. */
export async function sent(req: PayloadRequest): Promise<Record<string, unknown>> {
  if (!fromOurPage(req.headers) || !req.headers.get("content-type")?.startsWith("application/json")) refuse("This has to come from the dashboard's own page")
  const body: unknown = await req.json?.().catch(() => null)
  return body && typeof body === "object" && !Array.isArray(body) ? body as Record<string, unknown> : refuse("Nothing we can read came with this", 400)
}

type Db = { execute: (query: unknown) => Promise<unknown> }
const LOCK = 7_300_419 // any number: the same for every change of who works where
/**
 * All of it or nothing, and one after the other, also with two servers. So a link can't be used twice at
 * the same moment, and two brand owners can't remove each other. `work` gets the person as the
 * database knows them once it is their turn, not as they were when the request came in.
 */
export async function together<T>(req: PayloadRequest, work: (user: unknown) => Promise<T>): Promise<T> {
  const { db } = req.payload, id = await db.beginTransaction()
  if (!id) throw new Error("The database gave no transaction")
  req.transactionID = id
  try {
    await (db as unknown as { sessions: Record<string, { db: Db }> }).sessions[String(id)]!.db.execute(sql`select pg_advisory_xact_lock(${LOCK})`)
    const now = req.user && await req.payload.findByID({ collection: "staff", id: req.user.id, depth: 0, overrideAccess: true, disableErrors: true, req })
    const done = await work(now ? await withRights(req.payload, now, req) : null)
    await db.commitTransaction(id)
    return done
  } catch (error) { await db.rollbackTransaction(id); throw error } finally { delete req.transactionID }
}
