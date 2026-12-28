import { Inject, Injectable } from "@nestjs/common"
import { asSeen, Database, type Held, type Keeper, type Somebody } from "../platform/index.js"

/** Who may open stores for a business, by their number. The dashboard's list for the brand says who, and takes them away here too. */
@Injectable()
export class OpeningPrivacy implements Keeper {
  constructor(@Inject(Database) private readonly db: Database) {}

  // Of no single store, because the store isn't there yet.
  async find(of: Somebody): Promise<Held[]> {
    if (!of.person || of.shop) return []
    const rows = await this.db.as("opening", (tx) => tx.query<{ since: Date }>("select since from opening.openers where person = $1 order by business", [of.person]))
    return rows.map((r) => ({ what: "May open stores for a business", shop: null, stays: { why: "Take them off the brand's list of who opens its shops first, and then nothing of it is left.", again: true }, facts: { since: r.since } }))
  }
  async erase(of: Somebody, print: string) { return asSeen(await this.find(of), print) }
}
