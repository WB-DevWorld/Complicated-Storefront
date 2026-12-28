import { Inject, Injectable, type OnModuleInit } from "@nestjs/common"
import { payoutPaid } from "../ledger/index.js"
import { mails, sendersNow } from "../messages/index.js"
import { partChanged, Parts } from "../parts/index.js"
import { Events, type PlaceId, type Tx } from "../platform/index.js"
import { changeAsked } from "../receiving/index.js"
import { Registry } from "../registry/index.js"
import { dashboard, type Lang, langOf, moneyIn } from "./letters.js"

type What = "order" | "cancelled" | "return" | "payout"
/** What protects a seller's money. It goes out whatever the store's setting for emails says. */
type Alarm = "account" | "address"
type News = { key: string; what: What; place: PlaceId; /** Under /business/<place>. */ page: string; test: boolean; facts: (lang: Lang) => Record<string, string> }
/** For so long the mail service is asked again. An order is still to be sent after a weekend. */
const HOURS = 72

/**
 * Tells a seller by email about a new paid order, its cancellation, a return that a customer asks for, and a payout.
 * The email waits in `messages` in the same transaction as the job that asked for it. Its key names the order, the
 * return or the payout for ever, so however often something is said, it is told once.
 */
@Injectable()
export class Notices implements OnModuleInit {
  constructor(@Inject(Events) private readonly events: Events, @Inject(Parts) private readonly parts: Parts, @Inject(Registry) private readonly registry: Registry) {}
  onModuleInit() {
    this.events.on(partChanged, "sellers", "part-news", (tx, { part }) => this.ofPart(tx, part))
    this.events.on(changeAsked, "sellers", "account-news", (tx, { place, from }) => this.ofAccount(tx, place, from))
    this.events.on(payoutPaid, "sellers", "payout-news", async (tx, x) => {
      const place = await this.registry.place(x.place, tx)
      if (place && await sinceOf(tx, place.store)) await this.tell(tx, { key: `seller|payout|${x.payout}`, what: "payout", place: x.place, page: "money", test: x.test, facts: (lang) => ({ amount: moneyIn(lang, x.amount, x.currency) }) })
    })
  }

  /** Somebody asked for another account. Whoever took over a seller's sign-in can't stop this. */
  private async ofAccount(tx: Tx, id: PlaceId, from: string) {
    const place = await this.registry.place(id, tx)
    // The owners of a store hear of its own account from `receiving`.
    if (!place || place.business === place.host) return
    const to = await addressOf(tx, id)
    await alarm(tx, "account", { id: `${id}|${from}`, place: id, store: (await this.registry.store(place.store, tx))!, to, page: "account", facts: (lang) => ({ day: new Date(from).toLocaleDateString(lang === "fr" ? "fr" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) }) })
  }

  /** `parts` says only that something is new. What is told follows from how the part stands now. */
  private async ofPart(tx: Tx, id: string) {
    const p = await this.parts.part(id, tx)
    // The store's own goods are its staff's work.
    if (!p || p.business === p.host) return
    const since = await sinceOf(tx, p.store)
    if (!since) return
    const is = { place: p.place, page: `orders/${id}`, test: p.test, facts: (lang: Lang) => ({ order: String(p.number ?? p.order), pieces: String(p.pieces), amount: moneyIn(lang, p.goods, p.currency) }) }, order = `seller|order|${id}`
    if (p.state === "ready" && p.paidAt && Date.parse(p.paidAt) >= since.getTime()) await this.tell(tx, { ...is, key: order, what: "order" })
    // Only whoever was told to send it has to hear that they shouldn't.
    if (p.state === "cancelled" && (await mails.states(tx, [order])).has(order)) await this.tell(tx, { ...is, key: `seller|cancelled|${id}`, what: "cancelled" })
    for (const r of await this.parts.returnsAsked(id, tx)) if (r.at >= since) await this.tell(tx, { ...is, key: `seller|return|${r.id}`, what: "return" })
  }

  private async tell(tx: Tx, n: News) {
    const place = (await this.registry.place(n.place, tx))!, store = (await this.registry.store(place.store, tx))!, desk = dashboard(), sender = sendersNow().get(store.key)
    // The job fails, comes back by itself and in the end waits for a person: nothing is lost while a setting is missing.
    if (!desk || !sender) throw new Error("The emails to sellers are on, and this store has no sender or DASHBOARD_ORIGIN is missing")
    const to = await addressOf(tx, n.place)
    // A place that the platform made by hand has no application, and so no address.
    if (!to?.email) return console.error(JSON.stringify({ event: "seller_not_told", place: n.place, about: n.key, reason: "no address" }))
    const lang = langOf(to.lang, to.country), t = WORDS[lang], facts: Record<string, string> = { ...n.facts(lang), store: sender.name }, say = (text: string) => text.replace(/\{(\w+)\}/g, (_, k: string) => facts[k] ?? "")
    await mails.notice(tx, { key: n.key, shop: store.key, address: to.email, hours: HOURS, subject: `${n.test ? "[Test] " : ""}${say(t[n.what].subject)}`,
      words: [t.dear, "", ...(n.test ? [t.test, ""] : []), say(t[n.what].words), "", `${t.more}\n${desk}/business/${n.place}/${n.page}`, "", sender.name].join("\n") })
  }
}

export type To = { email: string | null; lang: Lang | null; country: string | null }
const addressOf = async (tx: Tx, place: PlaceId) => (await tx.query<To>("select email, lang, country from sellers.applications where place = $1 order by closed, approved_at desc limit 1", [place]))[0]
/**
 * About a step that a thief would take. Under the platform's name when it has a sender, or else the store's. Without
 * either it is only on the page: an email that waits for a setting would come when the change has long counted.
 */
export async function alarm(tx: Tx, what: Alarm, x: { id: string; place: PlaceId; store: { key: string; name: string }; to: To | undefined; page: string; facts?: (lang: Lang) => Record<string, string> }) {
  const senders = sendersNow(), shop = ["platform", x.store.key].find((s) => senders.has(s)), desk = dashboard(), key = `seller|${what}|${x.id}`
  if (!shop || !desk || !x.to?.email) return console.error(JSON.stringify({ event: "seller_not_told", place: x.place, about: key, reason: x.to?.email ? "no sender" : "no address" }))
  const lang = langOf(x.to.lang, x.to.country), t = ALARMS[lang], facts: Record<string, string> = { ...x.facts?.(lang), store: x.store.name }, say = (text: string) => text.replace(/\{(\w+)\}/g, (_, k: string) => facts[k] ?? "")
  await mails.notice(tx, { key, shop, address: x.to.email, hours: HOURS, subject: say(t[what].subject), words: [WORDS[lang].dear, "", say(t[what].words), "", `${desk}/business/${x.place}${x.page && `/${x.page}`}`, "", senders.get(shop)!.name].join("\n") })
}
const ALARMS: Record<Lang, Record<Alarm, { subject: string; words: string }>> = {
  en: { account: { subject: "Your money from {store} is to go to another account", words: "Somebody asked that your money from sales in {store} goes to another account, from {day}.\n\nWas it you? Then you have nothing to do.\n\nWasn’t it you, or somebody who works with you? Take it back before {day}, and tell the store:" },
    address: { subject: "We write to another address from now on", words: "Somebody changed the email address of your place in {store}. This is the last email to this address.\n\nWas it you? Then you have nothing to do.\n\nWasn’t it you, or somebody who works with you? Then somebody else may be using your account. Change your password, look who works for you, and tell the store:" } },
  fr: { account: { subject: "Votre argent de {store} doit aller sur un autre compte", words: "Quelqu’un a demandé que l’argent de vos ventes dans {store} aille sur un autre compte, à partir du {day}.\n\nC’était vous ? Alors vous n’avez rien à faire.\n\nCe n’était ni vous, ni quelqu’un qui travaille avec vous ? Annulez ce changement avant le {day} et prévenez la boutique :" },
    address: { subject: "Nous écrivons désormais à une autre adresse", words: "Quelqu’un a changé l’adresse e-mail de votre place dans {store}. Ceci est le dernier message envoyé à cette adresse.\n\nC’était vous ? Alors vous n’avez rien à faire.\n\nCe n’était ni vous, ni quelqu’un qui travaille avec vous ? Quelqu’un d’autre utilise peut-être votre compte. Changez votre mot de passe, vérifiez qui travaille pour vous et prévenez la boutique :" } },
}

/** Since when this store's sellers get emails. Null: they don't. */
const sinceOf = async (tx: Tx, store: string) => (await tx.query<{ at: Date }>("select emails_at at from sellers.stores where store = $1 and emails", [store]))[0]?.at ?? null

/** Nothing about the customer: not a name, an address or their words. Those are on the page, behind the sign-in. */
const WORDS: Record<Lang, { dear: string; more: string; test: string } & Record<What, { subject: string; words: string }>> = {
  en: { dear: "Hello,", more: "Sign in to see everything:", test: "This is a test. Don’t send any goods. No real money moves.",
    order: { subject: "New order {order}", words: "You have a new paid order in {store}. Please pack it, and say on the page when it has left.\n\nPieces: {pieces}\nPrice of the goods: {amount}" },
    cancelled: { subject: "Order {order} was cancelled", words: "This order in {store} was cancelled. Please don’t send it." },
    return: { subject: "Order {order}: a customer wants to send goods back", words: "A customer of {store} wants to send back goods from this order. Please agree, or say why not." },
    payout: { subject: "You were paid {amount}", words: "{store} has sent you {amount}. It can take some time until your bank or your Mobile Money shows it." } },
  fr: { dear: "Bonjour,", more: "Connectez-vous pour tout voir (la page est en anglais) :", test: "Ceci est un test. N’envoyez aucun article. Aucun argent réel ne circule.",
    order: { subject: "Nouvelle commande {order}", words: "Vous avez une nouvelle commande payée dans {store}. Préparez-la, puis indiquez sur la page quand elle est partie.\n\nNombre d’articles : {pieces}\nPrix des articles : {amount}" },
    cancelled: { subject: "La commande {order} est annulée", words: "Cette commande dans {store} a été annulée. Ne l’envoyez pas." },
    return: { subject: "Commande {order} : un client veut renvoyer des articles", words: "Un client de {store} veut renvoyer des articles de cette commande. Acceptez, ou indiquez pourquoi vous refusez." },
    payout: { subject: "Un versement de {amount} vous a été envoyé", words: "{store} vous a envoyé {amount}. Votre banque ou votre compte Mobile Money peut mettre un peu de temps à l’afficher." } },
}
