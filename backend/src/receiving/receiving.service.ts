import { Inject, Injectable, type OnModuleInit } from "@nestjs/common"
import { type BusinessId, Database, Events, newId, type PlaceId, refuse, Rounds, type Tx } from "../platform/index.js"
import { type Business, Registry } from "../registry/index.js"
import { accountChanged, changeAsked } from "./events.js"
import { mails, sendersNow } from "../messages/index.js"
import { sameName } from "./names.js"
import { keyNow, Paystack, type Way } from "./paystack.js"

/** For people: never more of the number than its last digits. */
export type Account = { id: string; business: BusinessId; service: "paystack" | "main"; way: Way | null; bank: string | null; last: string | null; nameThere: string | null; currency: string; test: boolean; status: "look" | "usable" | "stopped"; madeAt: Date }
/** For a payment. `code` is what the payment service calls it, or "main"; `number` is its number in the service's lists. */
export type Receiving = { id: string; business: BusinessId; code: string; number: string | null; currency: string; test: boolean; since: Date }
export type NoAccount = { why: "none" | "look" | "stopped" }
type Choice = { id: string; place: PlaceId; account: string; countsFrom: Date; askedBy: string; askedAt: Date; counts: boolean }

const ACCOUNT = `id, business, service, way, bank, last, name_there as "nameThere", currency, test, status, made_at as "madeAt"`
const LOOKS = 10, DAY = 86_400_000, NONE = "This business has no such account."
/** Days before a changed account counts. A thief who gets into somebody's sign-in is seen before money moves. */
const waitDays = () => { const n = Number(process.env.RECEIVING_WAIT_DAYS || 3); return Number.isFinite(n) && n >= 1 ? n : 3 }

/**
 * Where a business's money goes. It answers and changes; whether the person may is checked before. `by`: AccessLobby's
 * number of the person, or the name of the program. What only the platform may do says so.
 */
@Injectable()
export class ReceivingAccounts implements OnModuleInit {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Events) private readonly events: Events, @Inject(Rounds) private readonly rounds: Rounds, @Inject(Registry) private readonly registry: Registry, @Inject(Paystack) private readonly paystack: Paystack) {}
  onModuleInit() { this.rounds.every("receiving", () => 60, () => this.tell()) }

  /**
   * The account that counts for a seller place at a moment, now when none is named, or why nothing can be sent. For
   * a store's own goods ask with its own place. Never guess: without an account nobody can pay there.
   */
  async accountFor(place: PlaceId, at?: Date, tx?: Tx): Promise<Receiving | NoAccount> {
    const work = async (t: Tx) => (await t.query<Receiving & { status: Account["status"] }>(`select a.id, a.business, a.code, a.number, a.currency, a.test, a.status, c.counts_from as since from receiving.choices c join receiving.accounts a on a.id = c.account
      where c.place = $1 and c.taken_back_at is null and c.counts_from <= coalesce($2::timestamptz, now()) order by c.counts_from desc, c.id desc limit 1`, [place, at ?? null]))[0]
    const found = await (tx ? this.db.inside(tx, "receiving", work) : this.db.as("receiving", work))
    if (!found) return { why: "none" }
    const { status, ...account } = found
    return status === "usable" ? account : { why: status }
  }

  banks(currency: string) { return this.paystack.banks(currency) }

  /** Whose account a number is, for the person to compare. Asked of the bank, a few times an hour at most. */
  async look(business: BusinessId, x: { currency: string; bank: string; account: string }) {
    const { found, bank } = await this.ask(business, x)
    return { nameThere: found, bank: bank.name, way: bank.way, same: await this.isTheirs(business, found) }
  }

  /** Adds an account. `nameThere`: the name that the person saw and said yes to. */
  async add(business: BusinessId, x: { currency: string; bank: string; account: string; nameThere: string; by: string }): Promise<Account> {
    const { found, bank, of } = await this.ask(business, x)
    if (found !== x.nameThere) refuse("The name on this account isn't the one you saw. Look at it once more.", 409)
    const { test } = keyNow()!, same = await this.isTheirs(business, found), { code, number } = await this.paystack.make({ business, name: of.legalName ?? of.name, bank: bank.code, account: x.account })
    return this.db.within({ business }, "receiving", async (tx) => {
      const [made] = await tx.query<Account>(`insert into receiving.accounts (id, business, service, code, number, test, way, bank, last, name_there, currency, status, made_by) values ($1, $2, 'paystack', $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) returning ${ACCOUNT}`,
        [newId("rcv"), business, code, number, test, bank.way, bank.name, x.account.slice(-4), found, x.currency, same ? "usable" : "look", x.by])
      await this.note(tx, business, null, x.by, `Added the account at ${bank.name} that ends in ${made!.last}${same ? "" : ". The name on it is another, so the platform looks at it first"}`)
      return made!
    })
  }

  /** The platform only: money of our own companies stays in the platform's own account. Asking again gives the same one. */
  async addMain(business: BusinessId, x: { currency: string; by: string }): Promise<Account> {
    await this.active(business)
    return this.db.within({ business }, "receiving", async (tx) => {
      await tx.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [`receiving main ${business}`])
      const [had] = await tx.query<Account>(`select ${ACCOUNT} from receiving.accounts where business = $1 and service = 'main' and currency = $2`, [business, x.currency])
      if (had) return had
      const [made] = await tx.query<Account>(`insert into receiving.accounts (id, business, service, code, test, currency, status, made_by) values ($1, $2, 'main', 'main', false, $3, 'usable', $4) returning ${ACCOUNT}`, [newId("rcv"), business, x.currency, x.by])
      await this.note(tx, business, null, x.by, "May use the platform's own account")
      return made!
    })
  }

  /** The platform only: an account is fine after a look, or nothing may be sent there from now on. */
  setStatus(business: BusinessId, id: string, x: { status: "usable" | "stopped"; by: string }): Promise<Account> {
    return this.db.within({ business }, "receiving", async (tx) => {
      const [was] = await tx.query<Account>(`select ${ACCOUNT} from receiving.accounts where id = $1 and business = $2 for update`, [id, business])
      if (!was) return refuse(NONE, 404)
      if (was.status === x.status) return was
      const [now] = await tx.query<Account>(`update receiving.accounts set status = $2 where id = $1 returning ${ACCOUNT}`, [id, x.status])
      await this.note(tx, business, null, x.by, `${x.status === "usable" ? "Allowed" : "Stopped"} the account that ends in ${was.last ?? "(the platform's own)"}`)
      for (const { place } of await tx.query<{ place: PlaceId }>("select distinct place from receiving.choices where account = $1 and taken_back_at is null and counts_from <= now()", [id])) await this.events.say(tx, accountChanged, { place, business })
      return now!
    })
  }

  /** From when on this account counts for a seller place. The first one counts at once, a change after some days, and `tell` says who hears of that by email. */
  async choose(business: BusinessId, place: PlaceId, x: { account: string; by: string; tell?: Tell }): Promise<{ countsFrom: Date; waits: boolean }> {
    await this.active(business)
    if ((await this.registry.place(place))?.business !== business) refuse("This business has no such seller place.", 404)
    return this.db.within({ business }, "receiving", async (tx) => {
      await tx.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [`receiving ${place}`])
      const [account] = await tx.query<Account>(`select ${ACCOUNT} from receiving.accounts where id = $1 and business = $2`, [x.account, business])
      if (!account) return refuse(NONE, 404)
      if (account.status === "stopped") refuse("Nothing can be sent to this account. Choose another.", 409)
      const all = await this.choices(tx, place), now = all.find((c) => c.counts), waiting = all.filter((c) => !c.counts && c.countsFrom > new Date())
      if (waiting.length) refuse("Another change waits already. Take it back first.", 409)
      if (now?.account === account.id) return { countsFrom: now.countsFrom, waits: false }
      const from = new Date(now ? Date.now() + waitDays() * DAY : Date.now())
      const [made] = await tx.query<{ id: string }>("insert into receiving.choices (business, place, account, counts_from, asked_by, told_at) values ($1, $2, $3, $4, $5, $6) returning id::text", [business, place, account.id, from, x.by, now ? null : from])
      const which = account.service === "main" ? "the platform's own account" : `the account that ends in ${account.last}`
      await this.note(tx, business, place, x.by, now ? `Asked that money goes to ${which} from ${from.toISOString()}` : `Money goes to ${which}`)
      if (now && x.tell) await tellOwners(tx, made!.id, x.tell, which, from)
      if (now) await this.events.say(tx, changeAsked, { place, business, from: from.toISOString() })
      else await this.events.say(tx, accountChanged, { place, business })
      return { countsFrom: from, waits: Boolean(now) }
    })
  }

  /** While a change waits, anybody who may choose can take it back, and so can the platform. */
  takeBack(business: BusinessId, place: PlaceId, by: string) {
    return this.db.within({ business }, "receiving", async (tx) => {
      const gone = await tx.query("update receiving.choices set taken_back_at = now(), taken_back_by = $3 where place = $1 and business = $2 and taken_back_at is null and counts_from > now() returning id", [place, business, by])
      if (!gone.length) refuse("No change waits.", 409)
      await this.note(tx, business, place, by, "Took back the change of account")
      return { done: true }
    })
  }

  /** For the page of one place: the business's accounts, and what was chosen and done here. Accounts are added for the whole business. */
  list(business: BusinessId, place: PlaceId) {
    return this.db.within({ business }, "receiving", async (tx) => {
      const { host } = (await this.registry.place(place, tx))!
      return {
        business, own: host === business,
        // Paystack pays out in the money of the country where the store's own business is, wherever a seller lives.
        country: (await this.registry.business(host, tx))!.country,
        accounts: await tx.query<Account>(`select ${ACCOUNT} from receiving.accounts where business = $1 order by made_at, id`, [business]),
        choices: (await this.choices(tx, place)).filter((c) => c.counts || c.countsFrom > new Date()),
        history: await tx.query<{ who: string; what: string; at: Date }>("select who, what, at from receiving.history where business = $1 and (place is null or place = $2) order by id desc limit 100", [business, place]),
      }
    })
  }
  /** The platform only: what waits for its look, of every business. */
  async waiting() { return { accounts: await this.db.as("receiving", (tx) => tx.query<Account>(`select ${ACCOUNT} from receiving.accounts where status = 'look' order by made_at limit 200`)) } }

  /** Says of each change that it counts now. */
  private tell() {
    return this.db.as("receiving", async (tx) => {
      for (const c of await tx.query<{ place: PlaceId; business: BusinessId }>("update receiving.choices set told_at = now() where told_at is null and taken_back_at is null and counts_from <= now() returning place, business")) await this.events.say(tx, accountChanged, c)
    })
  }

  private choices(tx: Tx, place?: PlaceId) {
    return tx.query<Choice>(`select id::text, place, account, counts_from as "countsFrom", asked_by as "askedBy", asked_at as "askedAt",
      counts_from <= now() and row_number() over (partition by place, counts_from <= now() order by counts_from desc, id desc) = 1 as counts
      from receiving.choices where taken_back_at is null and ($1::text is null or place = $1) order by place, counts_from desc, id desc`, [place ?? null])
  }
  /** Counts the question first, so that nobody finds out names by trying numbers. */
  private async ask(business: BusinessId, x: { currency: string; bank: string; account: string }) {
    const of = await this.active(business), bank = (await this.paystack.banks(x.currency)).find((b) => b.code === x.bank)
    if (!bank) return refuse("Choose the bank or network from the list.")
    const many = await this.db.within({ business }, "receiving", async (tx) => {
      await tx.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [`receiving looks ${business}`])
      await tx.query("delete from receiving.looks where business = $1 and at < now() - interval '1 hour'", [business])
      const [{ n } = { n: 0 }] = await tx.query<{ n: number }>("select count(*)::int n from receiving.looks where business = $1", [business])
      if (n < LOOKS) await tx.query("insert into receiving.looks (business) values ($1)", [business])
      return n >= LOOKS
    })
    if (many) refuse("Too many numbers were tried. Try again in an hour.", 429)
    return { found: await this.paystack.nameOf(bank.code, x.account), bank, of }
  }
  private async isTheirs(business: BusinessId, there: string) { const b = await this.registry.business(business); return sameName(there, [b!.legalName, b!.name]) }
  private async active(business: BusinessId): Promise<Business> {
    const b = await this.registry.business(business)
    if (!b) return refuse("There is no such business.", 404)
    return b.status === "active" ? b : refuse(`This business is ${b.status}.`, 409)
  }
  private note(tx: Tx, business: BusinessId, place: PlaceId | null, who: string, what: string) { return tx.query("insert into receiving.history (business, place, who, what) values ($1, $2, $3, $4)", [business, place, who, what]) }
}

/** The shop as its owners know it, its short name in the dashboard, and their addresses. */
export type Tell = { shop: string; key: string; emails: string[] }
/** The platform's own sender in MAIL_SENDERS. Its `address` is the dashboard's. No business can have this short name. */
const PLATFORM = "platform"
/** Whoever took over somebody's account can't stop this: it goes to every owner, and is kept with the change itself. */
async function tellOwners(tx: Tx, change: string, { shop, key, emails }: Tell, which: string, from: Date) {
  const sender = sendersNow().get(PLATFORM), day = from.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
  // Kept without a sender, it would go out weeks later, when one is set.
  if (!sender) return console.error(JSON.stringify({ event: "account_change_not_told", reason: "MAIL_SENDERS has no platform" }))
  const words = `Hello,\n\nsomebody asked that the money of ${shop} goes to ${which}, from ${day}.\n\nWas it you? Then you have nothing to do.\n\nWasn't it you, or another owner? Take it back before ${day}, and tell us:\n${sender.address}/admin/money?shop=${key}\n\n${sender.name}\n`
  for (const [i, address] of [...new Set(emails.map((e) => e.toLowerCase()))].entries()) await mails.add(tx, { key: `receiving|${change}|${i}`, shop: PLATFORM, address, subject: `The money of ${shop} is to go to another account`, words })
}
