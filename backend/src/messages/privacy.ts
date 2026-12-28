import { Inject, Injectable } from "@nestjs/common"
import { asSeen, Database, type Held, type Keeper, type Somebody, type Tx } from "../platform/index.js"

/** Emails to somebody that are still kept. An answer to a question goes with its question, in `service`. */
@Injectable()
export class MessagesPrivacy implements Keeper {
  constructor(@Inject(Database) private readonly db: Database) {}

  find(of: Somebody) { return this.db.as("messages", async (tx) => (await this.all(tx, of)).map((x) => x.held)) }
  erase(of: Somebody, print: string) {
    return this.db.as("messages", async (tx) => {
      const all = await this.all(tx, of), answer = asSeen(all.map((x) => x.held), print)
      // The line stays without them, so that the same email is never sent twice.
      await tx.query("update messages.mails set address = null, subject = null, words = null, html = null where id = any($1::bigint[])", [all.filter((x) => !x.held.stays).map((x) => x.id)])
      return answer
    })
  }
  private async all(tx: Tx, of: Somebody): Promise<{ id: string; held: Held }[]> {
    const rows = await tx.query<{ id: string; shop: string; state: string; address: string; subject: string; words: string; made_at: Date }>(`select id, shop, state, address, subject, words, made_at from messages.mails
      where ($1::text is null or shop = $1) and lower(address) = any($2) and not starts_with(key, 'answer|') order by id for update`, [of.shop?.key ?? null, of.emails])
    return rows.map((m) => ({ id: m.id, held: { what: "An email to them", shop: m.shop, stays: ["waiting", "sending"].includes(m.state) ? { why: "It is on its way. Address and words go by themselves, at the latest 7 days after it was sent.", again: true } : null, facts: { to: m.address, subject: m.subject, words: m.words, made: m.made_at } } }))
  }
}
