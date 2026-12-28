import { Inject, Injectable } from "@nestjs/common"
import { asSeen, Database, type Held, type Keeper, type Person, type Somebody, type Tx } from "../platform/index.js"
import { note } from "./partners.service.js"

/** Somebody who is a referral partner of a shop. */
@Injectable()
export class PartnersPrivacy implements Keeper {
  constructor(@Inject(Database) private readonly db: Database) {}

  find(of: Somebody) { return this.db.as("partners", async (tx) => (await this.all(tx, of)).map((x) => x.held)) }
  erase(of: Somebody, print: string, by: Person) {
    return this.db.as("partners", async (tx) => {
      const all = await this.all(tx, of), answer = asSeen(all.map((x) => x.held), print)
      for (const { id, code, held } of all) if (!held.stays) { await tx.query("delete from partners.partners where id = $1", [id]); await note(tx, held.shop!, by, `Deleted the referral code ${code}`) }
      return answer
    })
  }
  private async all(tx: Tx, of: Somebody): Promise<{ id: number; code: string; held: Held }[]> {
    const rows = await tx.query<{ id: number; shop: string; code: string; name: string; email: string; until: string | null; note: string | null; created_at: Date }>("select id, shop, code, name, email, until::text, note, created_at from partners.partners where ($1::text is null or shop = $1) and lower(email) = any($2) order by id for update", [of.shop?.key ?? null, of.emails])
    return Promise.all(rows.map(async (p) => {
      const earned = await tx.query("select order_id as order, decision, currency, amount::float8 as amount, at from partners.lines where partner = $1 order by id", [p.id]), paid = await tx.query("select currency, amount::float8 as amount, reference, at from partners.handed where partner = $1 order by id", [p.id])
      return { id: p.id, code: p.code, held: { what: "A referral partner", shop: p.shop, stays: earned.length ? { why: "Something was decided about what they earned, and who was paid for what has to stay in the books.", again: false } : null, facts: { code: p.code, name: p.name, email: p.email, until: p.until, note: p.note, since: p.created_at, earned, paid } } }
    }))
  }
}
