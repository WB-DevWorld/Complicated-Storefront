import { Inject, Injectable, type OnModuleInit } from "@nestjs/common"
import { Database, Rounds, type Tx } from "../platform/index.js"
import { faultOf, notSent, post } from "./post.js"
import { sendersNow } from "./senders.js"

/** For so many days after the last try, address and words stay, to look into a complaint. */
const KEPT_DAYS = 7
/** In one round, so that a worker that is asked to stop soon does. */
const AT_ONCE = 5
type Mine = { id: string; key: string; shop: string; address: string; subject: string; words: string }

/** The worker's part. No transaction is open while the mail service thinks. */
@Injectable()
export class Sending implements OnModuleInit {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Rounds) private readonly rounds: Rounds) {}
  onModuleInit() {
    this.rounds.every("messages.send", () => (sendersNow().size ? 1 : 0), async () => { for (let i = 0; i < AT_ONCE && await this.next(); i++); })
    this.rounds.every("messages.empty", () => 3600, () => this.empty())
  }
  private as<T>(work: (tx: Tx) => Promise<T>) { return this.db.as("messages", work) }

  /**
   * Sends the message that has waited longest. False when there is none. Any number of workers may do this side by
   * side: it is marked as on its way first, and nobody picks up a marked one. So a worker that stops here leaves
   * "nobody knows", never two emails.
   */
  async next(): Promise<boolean> {
    const senders = sendersNow(), [m] = await this.as((tx) => tx.query<Mine>(`update messages.mails set state = 'sending', began_at = now() where id = (select id from messages.mails where state = 'waiting' and shop = any($1) order by id limit 1 for update skip locked)
      returning id, key, shop, address, subject, words`, [[...senders.keys()]]))
    if (!m) return false
    let state = "sent", problem: string | null = null
    try { await post(senders.get(m.shop)!, m.key, m.address, { subject: m.subject, text: m.words }) } catch (error) {
      problem = faultOf(error)
      console.error(JSON.stringify({ event: "message_not_sent", storefront: m.shop, message: m.key, unsure: !notSent(error), reason: problem }))
      // When it may have gone out after all, it stays marked, and staff are told so and decide.
      state = notSent(error) ? "failed" : "sending"
    }
    await this.as((tx) => tx.query("update messages.mails set state = $2, problem = $3, done_at = case when $2 = 'sending' then null else now() end where id = $1", [m.id, state, problem]))
    return true
  }
  /** Leaves only the fact. What still waits keeps everything. */
  async empty() {
    await this.as((tx) => tx.query("update messages.mails set address = null, subject = null, words = null where address is not null and state <> 'waiting' and coalesce(done_at, began_at) < now() - make_interval(days => $1)", [KEPT_DAYS]))
  }
}
