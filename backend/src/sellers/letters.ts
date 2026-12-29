import { Inject, Injectable, type OnModuleInit } from "@nestjs/common"
import { type MailState, mails, sendersNow } from "../messages/index.js"
import { Parts } from "../parts/index.js"
import { Database, historyOf, type PlaceId, reasonOf, refuse, Rounds, type StoreId, type Tx } from "../platform/index.js"
import { Registry } from "../registry/index.js"
import type { Staff } from "./shapes.js"
import { type Where, Whose } from "./whose.js"

export type Lang = "en" | "fr"
type To = "customer" | "seller"
type Side = To | "store" | "platform" | "system"
type What = "opened" | "said" | "offered" | "accepted" | "withdrew" | "decided" | "final" | "appealed" | "over" | "reminder"
type Letter = { key: string; dispute: string; side: To; what: What; amount: number | null; starts: boolean; handed_at: Date | null; told_at: Date | null; problem: string | null }
/** What a letter needs to know of its dispute. */
type About = { id: string; number: number; store: StoreId; place: PlaceId; part: string; order_id: string; order_number: number | null; currency: string; country: string; lang: "en" | "fr"; application: string | null; email: string | null; seller_lang: Lang | null; seller_country: string | null; answer_by: Date | null }
type Shown = { key: string; side: To; what: What; at: Date; state: "asking" | "nowhere" | "told" | MailState }

const COLUMNS = "key, dispute, side, what, amount::float8, starts, handed_at, told_at, problem", MINUTE = 60, history = historyOf("sellers")
const NONE = "There is no such letter here."

/** Both must be there: the shop's sender, and the address of the page where a seller answers. */
export const dashboard = () => { const at = process.env.DASHBOARD_ORIGIN?.trim().replace(/\/+$/, ""); return at && /^https?:\/\/[^/]+$/.test(at) ? at : null }
export const canTell = (shop: string) => dashboard() !== null && sendersNow().has(shop)

/**
 * Emails about a dispute, to whoever has to know what the other side did. The letter to a seller waits in `messages` in
 * the same transaction as the change. A customer's address isn't kept here, so it is asked for in a round of its own.
 * Days in which somebody has to act begin only when their letter was sent.
 */
@Injectable()
export class Letters implements OnModuleInit {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Parts) private readonly parts: Parts, @Inject(Registry) private readonly registry: Registry, @Inject(Whose) private readonly whose: Whose, @Inject(Rounds) private readonly rounds: Rounds) {}
  onModuleInit() { this.rounds.every("sellers.letters", () => MINUTE, () => this.due()) }

  /**
   * Tells everybody but the one who did it. `starts`: those whose days begin with this letter. True when somebody's
   * days wait for it; false in a trial without a sender, where people tell each other and the days begin at once.
   */
  async tell(tx: Tx, dispute: string, by: Side, what: What, step: number, amount: number | null = null, starts: To[] = []): Promise<boolean> {
    const d = await aboutOf(tx, dispute), shop = (await this.registry.store(d.store, tx))!.key
    if (!canTell(shop)) return false
    for (const side of ["customer", "seller"] as const) {
      if (side === by) continue
      // Many short remarks in one hour make one letter.
      if (what === "said" && (await tx.query("select 1 from sellers.dispute_letters where dispute = $1 and side = $2 and what = 'said' and made_at > now() - interval '1 hour'", [dispute, side])).length) continue
      const key = `dispute|${dispute}|${step}|${what}|${side}`, [l] = await tx.query<Letter>(`insert into sellers.dispute_letters (key, dispute, side, what, amount, starts) values ($1, $2, $3, $4, $5, $6) returning ${COLUMNS}`, [key, dispute, side, what, amount, starts.includes(side)])
      if (side === "seller") await this.hand(tx, l!, d, shop, d.email)
    }
    return starts.length > 0
  }
  /** Once, to a seller who hasn't answered and whose days are nearly over. Without a sender nobody is told, as with every other letter. */
  async remind(tx: Tx, dispute: string) {
    const [d] = await tx.query<{ state: string }>("select state from sellers.disputes where id = $1 for update", [dispute]), about = await aboutOf(tx, dispute), shop = (await this.registry.store(about.store, tx))!.key
    if (d!.state !== "answering" || !canTell(shop)) return
    const [l] = await tx.query<Letter>(`insert into sellers.dispute_letters (key, dispute, side, what, starts) values ($1, $2, 'seller', 'reminder', false) on conflict (key) do nothing returning ${COLUMNS}`, [`dispute|${dispute}|0|reminder|seller`, dispute])
    if (l) await this.hand(tx, l, about, shop, about.email)
  }

  /** Every minute: asks for the customers' addresses, and looks which letters went out. When Medusa is away, the next round tries again. */
  async due() {
    for (const { key, part, ...where } of await this.whose.openLetters()) await this.one(where, key, part).catch((error: Error) => console.error(JSON.stringify({ event: "dispute_letter_waits", letter: key, reason: reasonOf(error) })))
  }
  private async one(where: Where, key: string, part: string) {
    const work = <T>(does: (tx: Tx, l: Letter) => Promise<T>) => this.db.within(where, "sellers", async (tx) => does(tx, await letterOf(tx, key)))
    const shop = (await this.registry.store(where.store))!.key, waits = await work(async (_, l) => (l.handed_at ? null : l.side))
    if (waits && !canTell(shop)) return
    // Medusa is asked while no transaction is open.
    const email = waits === "customer" ? await this.parts.emailOf(part) : null
    await work(async (tx, l) => {
      if (l.told_at) return
      if (!l.handed_at) { const d = await aboutOf(tx, l.dispute); return this.hand(tx, l, d, shop, l.side === "customer" ? email : d.email) }
      if ((await mails.states(tx, [key])).get(key) === "sent") await this.told(tx, l)
    })
  }
  private async hand(tx: Tx, l: Letter, d: About, shop: string, address: string | null) {
    if (!address || (l.side === "seller" && !d.application)) { await tx.query("update sellers.dispute_letters set problem = 'no address' where key = $1", [l.key]); return }
    await mails.add(tx, { key: l.key, shop, address, ...letterFor(l, d, sendersNow().get(shop)!, dashboard()!, (await this.registry.place(d.place, tx))?.name ?? "") })
    await tx.query("update sellers.dispute_letters set handed_at = now(), problem = null where key = $1", [l.key])
  }
  /** It went out. Once everybody whose days depend on this turn was told, the days begin. */
  private async told(tx: Tx, l: Letter) {
    await tx.query("update sellers.dispute_letters set told_at = now() where key = $1", [l.key])
    if (!l.starts) return
    await tx.query("select 1 from sellers.disputes where id = $1 for update", [l.dispute])
    if ((await tx.query("select 1 from sellers.dispute_letters where dispute = $1 and what = $2 and starts and told_at is null", [l.dispute, l.what])).length) return
    await startDays(tx, l.dispute)
  }

  /** For staff: what became of each letter. */
  async ofDispute(tx: Tx, dispute: string): Promise<Shown[]> {
    const rows = await tx.query<Letter & { made_at: Date }>(`select ${COLUMNS}, made_at from sellers.dispute_letters where dispute = $1 order by made_at, key`, [dispute]), states = await mails.states(tx, rows.filter((l) => l.handed_at && !l.told_at).map((l) => l.key))
    return rows.map((l) => ({ key: l.key, side: l.side, what: l.what, at: l.made_at, state: l.told_at ? (l.handed_at ? "sent" : "told") : l.problem ? "nowhere" : !l.handed_at ? "asking" : states.get(l.key) ?? "unsure" }))
  }
  /** A person looks after a letter that didn't arrive: has it sent again, or has told them in another way. */
  async care(tx: Tx, shop: string, person: Staff, dispute: string, key: string, how: "again" | "told") {
    const l = await letterOf(tx, key)
    if (l.dispute !== dispute) refuse(NONE, 404)
    const state = (await this.ofDispute(tx, dispute)).find((x) => x.key === key)!.state
    if (how === "again") {
      if (!["failed", "unsure", "nowhere"].includes(state) || (l.handed_at && !(await mails.letGo(tx, key)))) refuse("This letter isn't waiting to be sent again.", 409)
      await tx.query("update sellers.dispute_letters set handed_at = null, problem = null where key = $1", [key])
    } else {
      if (!["failed", "unsure", "nowhere"].includes(state)) refuse("This letter is still on its way, or was sent.", 409)
      await tx.query("update sellers.dispute_letters set handed_at = null, problem = null where key = $1", [key]); await this.told(tx, l)
    }
    await history.note(tx, shop, person, "sellers", how === "again" ? "Had a letter about a dispute sent again" : `Told a ${l.side} about a dispute in another way than by email`)
    return { done: true }
  }
}

/** From now on the days count, for the seller's answer or for asking the platform. */
export const startDays = (tx: Tx, dispute: string) => tx.query(`update sellers.disputes d set
  answer_by = case when d.state = 'answering' and d.answer_by is null then now() + make_interval(days => coalesce((select s.answer_days from sellers.stores s where s.store = d.store), 3)) else d.answer_by end,
  due_at = case when d.state = 'decided' and d.due_at is null then now() + make_interval(days => coalesce((select s.appeal_days from sellers.stores s where s.store = d.store), 3)) else d.due_at end where d.id = $1`, [dispute])
/** Countries in whose offices people write French. A seller can choose otherwise. */
const FRENCH = new Set(["BF", "BI", "BJ", "CD", "CF", "CG", "CI", "CM", "DJ", "FR", "GA", "GN", "KM", "MC", "ML", "NE", "SN", "TD", "TG"])
export const langOf = (lang: Lang | null, country: string | null): Lang => lang ?? (FRENCH.has(country ?? "") ? "fr" : "en")
/** Whole minor units as people read them, with the currency's letters. */
export function moneyIn(lang: Lang, amount: number, currency: string) { const as = new Intl.NumberFormat(lang, { style: "currency", currency, currencyDisplay: "code" }); return as.format(amount / 10 ** (as.resolvedOptions().maximumFractionDigits ?? 2)) }
/** To the minute, and in the time of Ghana, which is UTC, because whoever reads it can be anywhere. */
const timeIn = (lang: Lang, at: Date) => `${at.toLocaleString(lang === "fr" ? "fr" : "en-GB", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" })} (UTC)`
const letterOf = async (tx: Tx, key: string): Promise<Letter> => (await tx.query<Letter>(`select ${COLUMNS} from sellers.dispute_letters where key = $1 for update`, [key]))[0] ?? refuse(NONE, 404)
const aboutOf = async (tx: Tx, id: string): Promise<About> => (await tx.query<About>(`select d.id, d.number, d.store, d.place, d.part, d.order_id, d.order_number, d.currency, d.country, d.lang, a.id application, a.email, a.lang seller_lang, a.country seller_country, d.answer_by from sellers.disputes d
  left join lateral (select id, email, lang, country from sellers.applications a where a.place = d.place order by a.closed, a.approved_at desc limit 1) a on true where d.id = $1`, [id]))[0]!

type Words = Record<What, string>
/** For customers. {seller} is the name that everybody reads in the shop. */
const CUSTOMER: Record<"en" | "fr", { subject: string; dear: string; more: string; words: Words }> = {
  en: { subject: "Your dispute about order {order}", dear: "Hello,", more: "Read everything and answer here, signed in with your account:", words: {
    opened: "", withdrew: "", reminder: "",
    said: "There is a new message about your dispute with {seller}.",
    offered: "{seller} offers to pay you back {amount}. If you accept, it goes back at once.",
    accepted: "{seller} agreed to pay you back {amount}. The dispute is over.",
    decided: "The store has decided that you get {amount} back. If you don’t agree, ask the platform to look at it again. The page says until when.",
    final: "The platform has decided that you get {amount} back. This decision is final.",
    appealed: "{seller} doesn’t agree with the store’s decision and asked the platform to look at it again.",
    over: "The decision was carried out: you get {amount} back. The dispute is over." } },
  fr: { subject: "Votre litige sur la commande {order}", dear: "Bonjour,", more: "Lisez tout et répondez ici, connecté à votre compte :", words: {
    opened: "", withdrew: "", reminder: "",
    said: "Il y a un nouveau message au sujet de votre litige avec {seller}.",
    offered: "{seller} propose de vous rembourser {amount}. Si vous acceptez, le remboursement part aussitôt.",
    accepted: "{seller} accepte de vous rembourser {amount}. Le litige est terminé.",
    decided: "La boutique a décidé que {amount} vous sont remboursés. Si vous n’êtes pas d’accord, demandez à la plateforme de réexaminer le litige. La page indique jusqu’à quand.",
    final: "La plateforme a décidé que {amount} vous sont remboursés. Cette décision est définitive.",
    appealed: "{seller} n’accepte pas la décision de la boutique et a demandé à la plateforme de réexaminer le litige.",
    over: "La décision a été appliquée : {amount} vous sont remboursés. Le litige est terminé." } },
}
const SELLER: typeof CUSTOMER = { en: { subject: "Dispute {number} about order {order}", dear: "Hello,", more: "Read everything and answer here:", words: {
  opened: "A customer has opened a dispute about your part of this order. Please answer in time: afterwards it is decided without your words. The page says until when. The money for it waits until the end.",
  reminder: "You haven’t answered this dispute yet. Please answer until {until}. Afterwards it is decided without your words.",
  said: "There is a new message in this dispute.", offered: "",
  accepted: "The customer accepted your offer of {amount}. It is paid back, and the dispute is over.",
  withdrew: "The customer took the dispute back. It is over, and your money is free again.",
  decided: "The store has decided that the customer gets {amount} back. If you don’t agree, ask the platform to look at it again. The page says until when.",
  final: "The platform has decided that the customer gets {amount} back. This decision is final.",
  appealed: "The customer doesn’t agree with the store’s decision and asked the platform to look at it again.",
  over: "The decision was carried out: the customer gets {amount} back. The dispute is over." } },
fr: { subject: "Litige {number} sur la commande {order}", dear: "Bonjour,", more: "Lisez tout et répondez ici (la page est en anglais) :", words: {
  opened: "Un client a ouvert un litige sur votre partie de cette commande. Répondez à temps : passé le délai, la décision est prise sans votre avis. La page indique jusqu’à quand. L’argent de cette partie est retenu jusqu’à la fin.",
  reminder: "Vous n’avez pas encore répondu à ce litige. Répondez avant le {until}. Passé ce délai, la décision est prise sans votre avis.",
  said: "Il y a un nouveau message dans ce litige.", offered: "",
  accepted: "Le client a accepté votre offre de {amount}. Le montant est remboursé et le litige est terminé.",
  withdrew: "Le client a retiré le litige. Il est terminé et votre argent n’est plus retenu.",
  decided: "La boutique a décidé que {amount} sont remboursés au client. Si vous n’êtes pas d’accord, demandez à la plateforme de réexaminer le litige. La page indique jusqu’à quand.",
  final: "La plateforme a décidé que {amount} sont remboursés au client. Cette décision est définitive.",
  appealed: "Le client n’accepte pas la décision de la boutique et a demandé à la plateforme de réexaminer le litige.",
  over: "La décision a été appliquée : {amount} sont remboursés au client. Le litige est terminé." } } }

/** Names the order and the step, and nothing that either of them wrote, nor how to reach the other. */
function letterFor(l: Letter, d: About, from: { name: string; address: string }, desk: string, seller: string) {
  const mine = l.side === "customer", lang = mine ? d.lang : langOf(d.seller_lang, d.seller_country), t = (mine ? CUSTOMER : SELLER)[lang]
  const link = mine ? `${from.address}/${d.country}/${d.lang}/account/orders/${d.order_id}/seller/${d.part}` : `${desk}/selling/${d.application}?see=disputes&dispute=${d.id}`
  const facts: Record<string, string> = { order: String(d.order_number ?? d.order_id), number: String(d.number), seller, amount: l.amount === null ? "" : moneyIn(lang, l.amount, d.currency), until: d.answer_by ? timeIn(lang, d.answer_by) : "" }
  const say = (text: string) => text.replace(/\{(\w+)\}/g, (_, k: string) => facts[k] ?? "")
  return { subject: say(t.subject), words: [t.dear, "", say(t.words[l.what]), "", `${t.more}\n${link}`, "", from.name].join("\n") }
}
