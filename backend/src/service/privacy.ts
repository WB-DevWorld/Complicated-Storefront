import { Inject, Injectable } from "@nestjs/common"
import { mails } from "../messages/index.js"
import { asSeen, Database, type Held, type Keeper, type Person, type Somebody, type Tx } from "../platform/index.js"
import { keyOf } from "./answers.js"
import { find, inLine, messagesOf, note, read, type Request, talking } from "./store.js"

const THEIRS = "($1::text is null or shop = $1) and (lower(email) = any($2) or regexp_replace(phone, '\\D', '', 'g') = any($3)) order by id"
const TRADE = "select * from service.trade_requests where ($1::text is null or shop = $1) and (lower(details ->> 'email') = any($2) or regexp_replace(details ->> 'phone', '\\D', '', 'g') = any($3)) order by id for update"
type Trade = { id: number; shop: string; reference: string | null; state: string; details: Record<string, unknown>; createdAt: Date }

/** What somebody asked a shop, and their requests for a trade account. What only counts how many want something names nobody and stays. */
@Injectable()
export class ServicePrivacy implements Keeper {
  constructor(@Inject(Database) private readonly db: Database) {}

  find(of: Somebody) { return this.db.as("service", async (tx) => (await this.all(tx, of)).map((x) => x.held)) }
  erase(of: Somebody, print: string, by: Person) {
    return this.db.as("service", async (tx) => {
      const all = await this.all(tx, of), answer = asSeen(all.map((x) => x.held), print)
      for (const { held, take } of all) if (!held.stays) await take(by)
      return answer
    })
  }

  private async all(tx: Tx, of: Somebody): Promise<{ held: Held; take: (by: Person) => Promise<unknown> }[]> {
    const values = [of.shop?.key ?? null, of.emails, of.phones], all = []
    // In line with whoever writes in one of them at this moment. They are read again after the wait.
    for (const r of (await find(tx, "requests", THEIRS, values)).toSorted((a, b) => (a.ref < b.ref ? -1 : 1))) await inLine(tx, talking(r.shop, r.ref))
    for (const r of await find(tx, "requests", THEIRS, values)) {
      const list = await messagesOf(tx, r.id)
      all.push({ held: { what: "A question, return or wish", shop: r.shop, stays: underWay(r) ? { why: "The return isn't finished. It goes once the goods are here and paid back, and the request is closed.", again: true } : null,
        facts: { number: r.ref, kind: r.kind, about: r.topic, state: r.state, name: r.name, email: r.email, phone: r.phone, language: r.lang, country: r.country, product: r.productTitle, order: r.order, pieces: r.quantity, place: r.place, neededBy: r.neededBy, helped: r.helped, sent: r.createdAt,
          messages: list.map((m) => ({ from: m.from === "customer" ? "you" : m.from === "staff" ? "the shop" : "a note of the shop", at: m.createdAt, words: m.words })) } },
      take: async (by: Person) => { await mails.forget(tx, list.map(keyOf)); await tx.query("delete from service.requests where id = $1", [r.id]); await note(tx, r.shop, by, "request", `Deleted request ${r.ref} with all its messages`) } })
    }
    for (const t of (await tx.query(TRADE, values)).map((row) => read<Trade>(row)))
      all.push({ held: { what: "A request for a trade account", shop: t.shop, stays: t.state === "waiting" ? { why: "It is on its way to ERPNext. It goes once it is there, so that somebody knows to remove it there too.", again: true } : null, facts: { ...t.details, inErpnext: t.reference, sent: t.createdAt } }, take: () => tx.query("delete from service.trade_requests where id = $1", [t.id]) })
    return all
  }
}
const underWay = (r: Request) => r.kind === "return" && r.stage !== null && ["agreed", "arrived", "refunded"].includes(r.stage) && r.state !== "closed"
