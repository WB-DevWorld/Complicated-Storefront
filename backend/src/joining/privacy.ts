import { Inject, Injectable } from "@nestjs/common"
import { asSeen, Database, type Held, type Keeper, type Somebody, type Tx } from "../platform/index.js"

type Row = { id: number; shop: string; kind: string; state: string; business_name: string; country: string; email: string; sells: string; lang: string; created_at: Date; answered_at: Date | null }

/** What somebody sent who wanted to sell in a shop or to open a store. All of it can go at any time: a link that is out works without it. */
@Injectable()
export class JoiningPrivacy implements Keeper {
  constructor(@Inject(Database) private readonly db: Database) {}
  find(of: Somebody) { return this.db.as("joining", async (tx) => (await this.all(tx, of)).map((x) => x.held)) }
  erase(of: Somebody, print: string) {
    return this.db.as("joining", async (tx) => {
      const all = await this.all(tx, of), answer = asSeen(all.map((x) => x.held), print)
      await tx.query("delete from joining.requests where id = any($1)", [all.map((x) => x.id)])
      return answer
    })
  }
  private async all(tx: Tx, of: Somebody): Promise<{ id: number; held: Held }[]> {
    const rows = await tx.query<Row>("select * from joining.requests where ($1::text is null or shop = $1) and lower(email) = any($2) order by id for update", [of.shop?.key ?? null, of.emails])
    return rows.map((r) => ({ id: r.id, held: { what: r.kind === "sell" ? "A request to sell in a shop" : "A request to open a store", shop: r.shop, stays: null, facts: { state: r.state, business: r.business_name, country: r.country, email: r.email, sells: r.sells, language: r.lang, sent: r.created_at, answered: r.answered_at } } }))
  }
}
