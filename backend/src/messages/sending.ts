import { Inject, Injectable, type OnModuleInit } from "@nestjs/common"
import { Database, Rounds, type Tx } from "../platform/index.js"
import { faultOf, forGood, notSent, post } from "./post.js"
import { shopsOwn } from "./messages.controller.js"
import { sendersNow } from "./senders.js"

/** For so many days after the last try, address and words stay, to look into a complaint. */
const KEPT_DAYS = 7
/** An automatic email older than this never goes out, unless it came with its own hours: an order's news of yesterday confuses more than it helps. */
export const LATE_HOURS = 12
/** In one round, so that a worker that is asked to stop soon does. */
const AT_ONCE = 5
type Mine = { id: string; key: string; shop: string; address: string; subject: string; words: string; html: string | null; automatic: boolean }

/** The worker's part. No transaction is open while the mail service thinks. */
@Injectable()
export class Sending implements OnModuleInit {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Rounds) private readonly rounds: Rounds) {}
  /** Whose turn it was last, so that one shop with many messages doesn't hold up the others. */
  private last = ""
  onModuleInit() {
    this.rounds.every("messages.send", () => (sendersNow().size ? 1 : 0), async () => { for (let i = 0; i < AT_ONCE && await this.next(); i++); })
    this.rounds.every("messages.empty", () => 3600, () => this.empty())
  }
  private as<T>(work: (tx: Tx) => Promise<T>) { return this.db.as("messages", work) }

  /**
   * Sends one message: the shops take turns, and within a shop the one that has waited longest goes first. False when there is none. Any number of workers may do this side by
   * side: it is marked as on its way first, and nobody picks up a marked one. So a worker that stops here leaves
   * "nobody knows", never two emails.
   */
  async next(): Promise<boolean> {
    const senders = sendersNow(), [m] = await this.as((tx) => tx.query<Mine>(`update messages.mails set state = 'sending', began_at = now(), tries = tries + 1 where id = (select id from messages.mails where state = 'waiting' and shop = any($1) and (try_at is null or try_at <= now()) and (not automatic or made_at > now() - make_interval(hours => coalesce(hours, $2))) order by shop <= $3, shop, id limit 1 for update skip locked)
      returning id, key, shop, address, subject, words, html, automatic`, [[...senders.keys()], LATE_HOURS, this.last]))
    if (!m) return false
    this.last = m.shop
    let state = "sent", problem: string | null = null
    try { await post(senders.get(m.shop)!, shopsOwn(m), m.address, { subject: m.subject, text: m.words, ...(m.html ? { html: m.html } : {}) }, m.automatic) } catch (error) {
      problem = faultOf(error)
      console.error(JSON.stringify({ event: "message_not_sent", storefront: m.shop, message: m.key, unsure: !notSent(error), reason: problem }))
      // When it may have gone out after all, it stays marked, and staff are told so and decide.
      state = !notSent(error) ? "sending" : !m.automatic ? "failed" : forGood(error) ? "refused" : "waiting"
    }
    // An automatic email that nobody will send again leaves its address and words in this very step: a private link stands in them.
    // One that has to wait is tried after 2, 4, 8 … minutes, and at least once an hour.
    await this.as((tx) => tx.query(`update messages.mails set state = $2, problem = $3, done_at = case when $2 in ('sending', 'waiting') then null else now() end,
      try_at = case when $2 = 'waiting' then now() + make_interval(mins => least(60, 2 ^ least(tries, 6))::int) end${m.automatic && state !== "waiting" ? ", address = null, subject = null, words = null, html = null" : ""} where id = $1`, [m.id, state, problem]))
    return true
  }
  /** Leaves only the fact. What still waits keeps everything, until it is too old to go out. */
  async empty() {
    const late = await this.as((tx) => tx.query<{ key: string; shop: string }>("update messages.mails set state = 'late', done_at = now(), address = null, subject = null, words = null, html = null where automatic and state = 'waiting' and made_at <= now() - make_interval(hours => coalesce(hours, $1)) returning key, shop", [LATE_HOURS]))
    for (const m of late) console.error(JSON.stringify({ event: "message_too_old", storefront: m.shop, message: m.key }))
    // From a worker that stopped in the middle. Nobody sends it again.
    await this.as((tx) => tx.query("update messages.mails set address = null, subject = null, words = null, html = null where automatic and address is not null and state <> 'waiting' and began_at < now() - interval '10 minutes'"))
    await this.as((tx) => tx.query("update messages.mails set address = null, subject = null, words = null where address is not null and state <> 'waiting' and coalesce(done_at, began_at) < now() - make_interval(days => $1)", [KEPT_DAYS]))
  }
}
