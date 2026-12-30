import { APIError, type Endpoint, type Payload, type PayloadRequest } from "payload"
import { type Id, idOf, isOwner, isStopped, owns, refuse } from "./access"
import { whoAsks } from "./auth"
import { Away, askBackend, backendOf, told, type Who } from "./backend"
import { note } from "./history"
import { platformDomain } from "./hosts"
import { vaultOn } from "./sealed"
import { setupLink } from "./setup"
import { beforeLists } from "./listed"
import { atOnce, sent, together } from "./together"

/**
 * Shops that a business opens by itself (docs/architecture/OPENING-A-STORE.md). The back end makes what a shop needs in
 * Medusa and knows its plan and where its money goes. It decides by the person's own number whether they may. This file
 * looks too, so that nobody is shown what they would be refused, and makes the shop here.
 * Off until BACKEND_PARTS names `opening`, there is a VAULT_KEY for the shop's key and a PLATFORM_DOMAIN for its address.
 */
export const openingOn = () => (process.env.BACKEND_PARTS ?? "").split(/\s+/).includes("opening") && backendOf() !== null && vaultOn() && Boolean(platformDomain())
const AWAY = "The part of the platform that opens shops doesn't answer now. Nothing was changed. Try again in a minute."
const all = { depth: 0, overrideAccess: true } as const

export type PlanTerms = { currency: string; price: number; percent: number; fixed: number; trialDays: number; introMonths: number; introPrice: number; marketplace: boolean; limits: { products: number | null; people: number | null; domains: number | null } }
export type Plan = { id: string; name: string; words: string; offered: boolean; terms: PlanTerms }
/** How a shop pays for its plan. A business chooses this first, and then a plan of that way. */
export type Way = "month" | "share" | "both"
/** Null: it costs nothing, so it stands under every way. */
export const wayOf = (t: Pick<PlanTerms, "price" | "percent" | "fixed">): Way | null => (t.price ? (t.percent || t.fixed ? "both" : "month") : t.percent || t.fixed ? "share" : null)
export type Held = PlanTerms & { plan: string; name: string; countsFrom: string; paysFrom: string; /** Until then each month costs only introPrice. */ introUntil: string | null }
export type Charge = { id: string; firstDay: string; until: string; amount: number; currency: string; test: boolean; status: "open" | "paid" | "waived" }
export type Account = { id: string; service: "paystack" | "main"; way: "bank" | "mobile_money" | null; bank: string | null; last: string | null; nameThere: string | null; currency: string; test: boolean; status: "look" | "usable" | "stopped" }
export type Missing = "plan" | "account" | "look" | "stopped" | "currency"
export type State = { store: string; place: string; name: string; kind: "single" | "marketplace"; status: string; made: { channel: boolean; key: boolean; stockPlace: boolean }; stuck: boolean; missing: Missing[]; pays: boolean; ready: boolean }
type Of = { business: string; store: string; place: string }

/** Asks the back end. What it refuses, people read in its own words. */
export async function askOpening<T>(what: string, body: object, patience?: number, who?: Who): Promise<T> {
  try { return await askBackend<T>(what, body, patience, who) } catch (error) {
    if (!(error instanceof Away)) throw error
    // The back end knows whoever opened the shop, and whom they invited there. A role in this dashboard alone says nothing to it.
    if (who && error.status === 404 && error.words?.includes("or it isn't yours")) throw new APIError("The part of the platform that keeps money and plans doesn't know you as an owner of this shop yet. Ask whoever opened it to make you an owner there too, on the page /business.", 403, undefined, true)
    if (error.words) throw new APIError(error.words, error.status, undefined, true)
    console.error(JSON.stringify({ event: "opening_away", reason: told(error) }))
    throw new APIError(AWAY, 503, undefined, true)
  }
}
/** In the name of the person who is signed in. The back end decides whether they may, and writes their number down. */
export const askAs = async <T>(req: PayloadRequest, what: string, body: object, patience?: number) => askOpening<T>(what, body, patience, (await whoAsks(req.headers)) ?? refuse("Sign in again.", 401))
/** The same number, for what this server tells by itself. */
const by = (req: PayloadRequest) => (req.user as { person?: string } | null)?.person ?? "dashboard"

type Brand = { id: number; name: string; company?: string | null; status: string; opens?: boolean | null; country?: string | null; openers?: unknown[] | null }
const approved = (b: Brand) => b.status === "active" && b.opens === true && Boolean(b.country)
/** The approved companies for which this person may open a shop. */
export async function brandsToOpen(payload: Payload, user: unknown, req?: PayloadRequest): Promise<Brand[]> {
  const id = (user as { id?: Id } | null)?.id
  if (!openingOn() || !id) return []
  const mine = isOwner(user) ? [] : [{ openers: { equals: id } }]
  return ((await payload.find({ ...all, collection: "brands", where: { and: [{ opens: { equals: true } }, { status: { equals: "active" } }, ...mine] }, sort: "name", pagination: false, req })).docs as Brand[]).filter(approved)
}
/** The back end's business for a brand, made there the first time. It hears the brand's names, status and openers on the way. */
async function businessOf(req: PayloadRequest, b: Brand) {
  const ids = (b.openers ?? []).map((x) => idOf(x) as number), { docs } = ids.length ? await req.payload.find({ ...all, collection: "staff", where: { id: { in: ids } }, pagination: false, req }) : { docs: [] }
  return (await askOpening<{ business: string }>("opening/business", { brand: String(b.id), name: b.name, legalName: b.company || null, country: b.country!.toUpperCase(), status: b.status, by: by(req), openers: docs.map((s) => s.person.toLowerCase()) })).business
}
/** After a brand was changed. The shops of a stopped one are closed here already, so nobody waits for the back end. */
export async function tellBrand(req: PayloadRequest, b: Brand) {
  if (!openingOn() || !b.opens || !b.country || b.status === "draft") return
  try { await beforeLists(() => businessOf(req, b)) } catch (error) { if (!(error instanceof APIError)) throw error; console.error(JSON.stringify({ event: "brand_not_told", brand: b.id, reason: error.message })) }
}

type Shop = { id: number; key: string; name: string; brand?: unknown; connection?: { salesChannelId?: string | null } | null }
const shopOf = async (payload: Payload, id: number, req?: PayloadRequest) => (await payload.find({ ...all, collection: "shops", where: { id: { equals: id } }, draft: true, limit: 1, req })).docs[0] as Shop | undefined
/** What the back end calls a shop, when it was opened this way. Null for every other shop. */
export async function storeOfShop(req: PayloadRequest, shop: Shop): Promise<Of | null> {
  const brand = idOf(shop.brand)
  if (!openingOn() || brand === undefined || !/^[a-z0-9]([a-z0-9]|-(?!-)){0,38}[a-z0-9]$/.test(shop.key)) return null
  const b = await req.payload.findByID({ ...all, collection: "brands", id: brand as number, req }) as Brand
  if (!b.opens || !b.country || b.status === "draft") return null
  const business = await businessOf(req, b), { store } = await askOpening<{ store: { id: string; place: string } | null }>("opening/find", { business, key: shop.key })
  return store && { business, store: store.id, place: store.place }
}
type Limited = "people" | "domains"
const PLACES: Record<Limited, [one: string, more: string]> = { people: ["person", "people"], domains: ["web domain of its own", "web domains of its own"] }
/**
 * Asks how many people or domains the shop's plan allows, and gives the check for it: with how many there are now, it
 * refuses one more. Asked before a step of the database begins, so that nobody waits there for the back end. When the
 * back end doesn't answer, only the check refuses: whoever takes somebody's access away never needs it.
 * A shop that the platform made has no plan and no limit. A smaller plan takes nothing away. It only stops the next one.
 */
export async function roomFor(req: PayloadRequest, shop: number, what: Limited): Promise<(now: number) => void> {
  try {
    const found = openingOn() ? await shopOf(req.payload, shop, req) : undefined, of = found ? await storeOfShop(req, found) : null
    const held = of && (await askOpening<{ now: Pick<Held, "name" | "limits"> | null }>("plans/limits", { business: of.business, store: of.store })).now, most = held ? held.limits[what] : null
    return (now) => { if (held && most !== null && now >= most) refuse(`The plan ${held.name} allows ${most || "no"} ${PLACES[what][most === 1 ? 0 : 1]} in this shop. Its owner can choose a larger plan under Money and plan.`, 409) }
  } catch (error) { return () => { throw error } }
}
export const stateOf = ({ business, store }: Of) => askOpening<State>("opening/state", { business, store })

/** Locks the shop's key up here as soon as Medusa has made it, and writes down its sales channel. */
async function connect(req: PayloadRequest, shop: Shop, of: Of) {
  const { totalDocs } = await req.payload.count({ collection: "keys", where: { and: [{ shop: { equals: shop.id } }, { kind: { equals: "medusa" } }] }, overrideAccess: true })
  if (totalDocs && shop.connection?.salesChannelId) return
  const { connection } = await askAs<{ connection: { token: string; channel: string } | null }>(req, "opening/connection", { store: of.store })
  if (!connection) return
  await atOnce(req.payload, async () => {
    const now = (await shopOf(req.payload, shop.id, req))!, keys = await req.payload.count({ collection: "keys", where: { and: [{ shop: { equals: shop.id } }, { kind: { equals: "medusa" } }] }, overrideAccess: true, req })
    if (!keys.totalDocs) await req.payload.create({ ...all, collection: "keys", data: { shop: shop.id, kind: "medusa", value: connection.token } as never, req })
    if (!now.connection?.salesChannelId) await req.payload.update({ ...all, collection: "shops", id: shop.id, draft: true, data: { connection: { ...now.connection, salesChannelId: connection.channel } } as never, req })
  }, req, `connect ${shop.id}`)
}

/**
 * Asked before a shop becomes public for the first time. Null: it wasn't opened by its business, so the platform owner
 * opens it. Otherwise the person reads what is missing, or gets the last step: the store in the back end opens with it.
 */
export async function opensWith(req: PayloadRequest, shop: number, at: Record<string, unknown>): Promise<(() => Promise<void>) | null> {
  const found = openingOn() ? await shopOf(req.payload, shop, req) : undefined, of = found ? await storeOfShop(req, found) : null
  if (!of) return null
  if (!owns(req.user, shop)) refuse("Only the shop's owner opens it for the first time.")
  const s = await stateOf(of)
  if (!s.ready) refuse(`Not published. ${WHY(s)}`, 409)
  // A trial changes nothing.
  return async () => { if (!req.context.trial) await askAs(req, "opening/open", { store: of.store, address: `${at.publicOrigin}${at.publicPath ?? ""}` }) }
}
export const SAYS: Record<Missing, string> = {
  plan: "Choose a plan.", account: "Say where your money goes.", look: "We are looking at your account, because the name on it is another than your business's.",
  stopped: "Nothing can be sent to your account any more. Choose another.", currency: "Your plan and your account have different currencies. Choose another plan or account.",
}
export const WHY = (s: State) => (s.missing.length ? SAYS[s.missing[0]!] : s.stuck ? "Something couldn't be made for this shop. The platform sees it and looks at it." : "The shop is still being made. That takes about a minute.")

const text = (x: unknown, most: number) => (typeof x === "string" && x.trim() && x.trim().length <= most ? x.trim() : null)
/** A new shop of an approved company, made by one of its own people. Pressed twice, or tried again after a fault, it is the same shop. */
const start: Endpoint = { path: "/opening/start", method: "post", handler: async (req) => {
  const x = await sent(req), name = text(x.name, 80), key = text(x.key, 40)
  if (!openingOn()) refuse("Opening shops isn't switched on here.", 409)
  if (!name) return refuse("Write the shop's name, with at most 80 letters", 400)
  // Its keys need a first letter, and the rest becomes a part of its address.
  if (!key || !/^[a-z]([a-z0-9]|-(?!-)){0,30}[a-z0-9]$/.test(key)) return refuse("The short name has 2 to 32 small letters, digits and single lines. It begins with a letter.", 400)
  if (typeof x.plan !== "string") refuse("Choose a plan", 400)
  if (x.kind !== undefined && x.kind !== "single" && x.kind !== "marketplace") refuse("Say who sells in the shop", 400)
  const brand = (await brandsToOpen(req.payload, req.user)).find((b) => b.id === x.brand)
  if (!brand) return refuse("You can't open a shop for this company.")
  const there = async () => (await req.payload.find({ ...all, collection: "shops", where: { key: { equals: key } }, draft: true, limit: 1, req })).docs[0] as Shop | undefined, had = await there()
  if (had && idOf(had.brand) !== brand.id) refuse("Another shop has this short name.", 409)
  const like = process.env.OPENING_LIKE ? (await req.payload.find({ ...all, collection: "shops", where: { key: { equals: process.env.OPENING_LIKE } }, locale: "all", limit: 1 })).docs[0] as { selling?: Record<string, unknown> } | undefined : undefined
  const business = await businessOf(req, brand), begun = await askAs<{ store: string; kind: State["kind"] }>(req, "opening/begin", { business, key, name, kind: x.kind ?? "single", plan: x.plan }, 10_000)
  const id = await together(req, async () => {
    const again = await there()
    if (again) return again.id
    // Where it sells and how customers pay there are the platform's to say, so they come from its own shop for this.
    const s = like?.selling, home = brand.country!.toLowerCase(), pays = ((s?.checkoutCountries ?? []) as string[]).includes(home)
    const { id } = await req.payload.create({ ...all, collection: "shops", locale: "en", draft: true, data: { name, key, brand: brand.id, _status: "draft", ...(begun.kind === "marketplace" ? { connection: { marketplace: true } } : {}), ...(pays ? { selling: { checkoutCountries: [home], payments: ((s!.payments ?? []) as { provider: string; label?: Record<string, string>; hosts?: { host: string }[] }[]).map((p) => ({ provider: p.provider, label: p.label?.en, hosts: (p.hosts ?? []).map(({ host }) => ({ host })) })) } } : {}) } as never, req })
    if (!isOwner(req.user)) {
      const me = await req.payload.findByID({ ...all, collection: "staff", id: req.user!.id as number, req })
      await req.payload.update({ ...all, collection: "staff", id: me.id, data: { shops: [...(me.shops ?? []), { shop: id, role: "owner" }] } as never, req })
    }
    await note(req, { shop: id, what: "opening", words: `Began the ${begun.kind === "marketplace" ? "marketplace" : "shop"} ${name}` })
    return id
  })
  return Response.json({ to: setupLink(key), id, store: begun.store })
} }

/** Whom a change of the account is told to: everybody who owns this shop now. The address is the one they signed in with, and they can't change it here. */
async function ownersOf(req: PayloadRequest, shop: number) {
  const { docs } = await req.payload.find({ ...all, collection: "staff", where: { and: [{ "shops.shop": { equals: shop } }, { "shops.role": { equals: "owner" } }] }, pagination: false, req })
  return docs.filter((s) => (s.shops ?? []).some((r) => idOf(r.shop) === shop && r.role === "owner")).flatMap((s) => s.email ?? []).slice(0, 50)
}

const digits = (x: unknown) => (typeof x === "string" ? x.replace(/[\s-]/g, "") : ""), known = (x: unknown): string => (typeof x === "string" && x.length <= 300 ? x : refuse("Choose from the list", 400))
/** What an owner does about the money and plan of a shop, and what only the platform does. The account's number passes through here and is written nowhere. */
const work: Endpoint = { path: "/:id/opening", method: "post", handler: async (req) => {
  const id = Number(req.routeParams?.id), x = await sent(req), platform = isOwner(req.user)
  if (!Number.isSafeInteger(id) || !owns(req.user, id)) refuse("Only the shop's owner sees and changes this.")
  if (x.do !== "look" && isStopped(req.user, id)) refuse("The platform has suspended this company. You can look, and change nothing.")
  const shop = await shopOf(req.payload, id), of = shop ? await storeOfShop(req, shop) : null
  if (!shop || !of) return refuse("This shop wasn't opened here, so the platform owner looks after this.", 409)
  const { business, place, store } = of, tell = (words: string) => note(req, { shop: id, what: "money", words }), json = (body: object) => Response.json(body, { headers: { "cache-control": "no-store" } })
  const account = () => ({ place, currency: known(x.currency), bank: known(x.bank), account: digits(x.account) })
  switch (x.do) {
    case "look": { const s = await stateOf(of); if (s.made.key && s.made.channel && !isStopped(req.user, id)) await connect(req, shop, of); return json({ made: Object.values(s.made).every(Boolean), stuck: s.stuck }) }
    case "name": return json(await askAs(req, "receiving/look", account(), 15_000))
    case "add": {
      const a = await askAs<Account>(req, "receiving/add", { ...account(), nameThere: known(x.nameThere) }, 15_000)
      await tell(`Added an account at ${a.bank} that ends in ${a.last}`)
      // Somebody who has none yet means this one.
      const { choices } = await askAs<{ choices: { place: string }[] }>(req, "receiving/list", { place })
      if (!choices.length) { await askAs(req, "receiving/choose", { place, account: a.id }); await tell(`The shop's money goes to the account that ends in ${a.last}`) }
      return json({ done: true })
    }
    case "choose": { const c = await askAs<{ countsFrom: string; waits: boolean }>(req, "receiving/choose", { place, account: known(x.account), tell: { shop: shop.name.slice(0, 120), key: shop.key, emails: await ownersOf(req, id) } }); await tell(c.waits ? `Asked for another account, from ${c.countsFrom.slice(0, 10)}` : "Chose where the shop's money goes"); return json({ done: true }) }
    case "take-back": await askAs(req, "receiving/take-back", { place }); await tell("Took back the change of account"); return json({ done: true })
    case "plan": { const c = await askAs<{ countsFrom: string }>(req, "plans/choose", { store, plan: known(x.plan) }); await tell(`Chose another plan, from ${c.countsFrom.slice(0, 10)}`); return json({ done: true }) }
    case "allow": case "stop": if (!platform) refuse("Only the platform owner does this."); await askAs(req, "receiving/status", { business, account: known(x.account), status: x.do === "allow" ? "usable" : "stopped" }); await tell(x.do === "allow" ? "The platform looked at the account and allows it" : "The platform stopped the account: nothing is sent there"); return json({ done: true })
    case "settle": if (!platform) refuse("Only the platform owner does this."); await askAs(req, "plans/settle", { business, charge: known(x.charge), how: x.how === "paid" ? "paid" : "waived", why: text(x.why, 300) ?? refuse("Write why, in a few words", 400) }); await tell(x.how === "paid" ? "The platform noted that a month is paid" : "The platform let a month go"); return json({ done: true })
    case "again": if (!platform) refuse("Only the platform owner does this."); await askAs(req, "opening/again", { business, store }); return json({ done: true })
    default: return refuse("Nothing we know was asked", 400)
  }
} }

const whole = (x: unknown, most: number, what: string): number => { const n = typeof x === "string" ? Number(x.trim() || 0) : NaN; return Number.isSafeInteger(n) && n >= 0 && n <= most ? n : refuse(`${what}: write a whole number up to ${most.toLocaleString("en")}`, 400) }
const amount = (x: unknown, digits: number, most: number, what: string): number => {
  const typed = typeof x === "string" ? x.trim() || "0" : ""
  // Read by its letters: 0.07 times 100 is not 7 for a computer.
  const m = /^(\d{1,10})(?:\.(\d+))?$/.exec(typed), n = m && (m[2] ?? "").length <= digits ? Number(`${m[1]}${(m[2] ?? "").padEnd(digits, "0")}`) : NaN
  return Number.isSafeInteger(n) && n <= most ? n : refuse(`${what}: write a number such as ${digits ? "12.5" : "12"}, without a sign or a comma`, 400)
}
const limit = (x: unknown, what: string) => (typeof x === "string" && x.trim() ? whole(x, 10_000_000, what) : null)
/** How many digits stand behind the point in this currency. */
export const digitsOf = (currency: string) => new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2
/** An amount as it was typed, in the currency's smallest unit. */
export const amountOf = (x: unknown, currency: string, what: string) => amount(x, digitsOf(currency), 1e12, what)
/** The plans that businesses choose from. Only the platform owner writes them, and their figures stand nowhere else. */
const writePlans: Endpoint = { path: "/opening/plans", method: "post", handler: async (req) => {
  const x = await sent(req)
  if (!isOwner(req.user)) refuse("Only the platform owner writes the plans.")
  if (!openingOn()) refuse("Opening shops isn't switched on here.", 409)
  if (x.do === "offer") { const p = await askAs<Plan>(req, "plans/change", { plan: known(x.plan), offered: x.offered === true }); await note(req, { what: "money", words: `${p.offered ? "Offers" : "No longer offers"} the plan ${p.name}` }); return Response.json({ done: true }) }
  if (x.do === "rate") {
    const base = known(x.base), currency = known(x.currency), rate = typeof x.rate === "string" && /^\d{1,9}(\.\d{1,6})?$/.test(x.rate.trim()) ? Number(x.rate) : 0
    if (!rate) refuse("Write a number such as 12.35, without a sign or a comma", 400)
    await askAs(req, "plans/rate", { base, currency, rate }); await note(req, { what: "money", words: `Said that 1 ${base} is ${rate} ${currency} for the plans` }); return Response.json({ done: true })
  }
  const name = text(x.name, 80) ?? refuse("Write the plan's name, with at most 80 letters", 400), words = typeof x.words === "string" && x.words.trim().length <= 500 ? x.words.trim() : refuse("The words about it may have at most 500 letters", 400)
  const currency = typeof x.currency === "string" && /^[A-Z]{3}$/.test(x.currency) ? x.currency : refuse("Write the currency with three capital letters, such as GHS", 400), digits = digitsOf(currency)
  const terms: PlanTerms = {
    currency, price: amount(x.price, digits, 1e12, "Price for each month"), percent: amount(x.percent, 2, 10_000, "Share of each sale"), fixed: amount(x.fixed, digits, 1e12, "Fixed amount of each sale"), trialDays: whole(x.trialDays, 366, "Days without paying"), introMonths: whole(x.introMonths, 12, "Months at a lower price"), introPrice: amount(x.introPrice, digits, 1e12, "Lower price"), marketplace: x.marketplace === true,
    limits: { products: limit(x.products, "Products"), people: limit(x.people, "People"), domains: limit(x.domains, "Domains") },
  }
  if (terms.introPrice > terms.price) refuse("The lower price is above the price for each month.", 400)
  if (terms.introPrice && !terms.introMonths) refuse("Write for how many months the lower price counts.", 400)
  const p = await askAs<Plan>(req, x.plan ? "plans/change" : "plans/make", { name, words, terms, ...(x.plan ? { plan: known(x.plan) } : {}) })
  await note(req, { what: "money", words: `${x.plan ? "Changed" : "Wrote"} the plan ${p.name}` })
  return Response.json({ done: true })
} }
export const openingStart = start, openingWork = work, openingPlans = writePlans
export type Waiting = { stores: { key: string; business: string; why: string[] }[]; accounts: { id: string; bank: string | null; last: string | null; nameThere: string | null; business: string; stores: { key: string; name: string }[]; sells: { place: string; name: string }[] }[] }
export const plansWritten = async (req: PayloadRequest) => (await askAs<{ plans: Plan[] }>(req, "plans/all", {})).plans
export const whatWaits = (req: PayloadRequest) => askAs<Waiting>(req, "opening/waiting", {})

/** In what Paystack pays out in each country where it works (paystack.com/docs/api, 28 December 2026). A plan's own currency says nothing about that. */
const PAID_OUT: Record<string, string> = { GH: "GHS", NG: "NGN", KE: "KES", ZA: "ZAR", CI: "XOF" }
/** Null: nobody can be paid out there yet. */
export const moneyThere = (country: string | null | undefined) => PAID_OUT[country?.toUpperCase() ?? ""] ?? null
export const countriesPaid = () => Object.keys(PAID_OUT)
export type Money = { of: Of; state: State; accounts: Account[]; choices: { place: string; account: string; countsFrom: string; counts: boolean }[]; plan: { now: Held | null; next: Held | null; offered: Plan[]; trialUsed: boolean; charges: Charge[] }; banks: Bank[]; /** Of an account in the company's country. Null: nobody can be paid out there yet. */ currency: string | null }
export type Bank = { code: string; name: string; way: "bank" | "mobile_money" }
/** For the page. Null: this shop wasn't opened by its business. */
export async function moneyOf(req: PayloadRequest, shop: Shop): Promise<Money | null> {
  const of = await storeOfShop(req, shop)
  if (!of) return null
  const [state, list, plan] = await Promise.all([stateOf(of), askAs<Pick<Money, "accounts" | "choices">>(req, "receiving/list", { place: of.place }), askAs<Money["plan"]>(req, "plans/of", { store: of.store })])
  const { country } = await req.payload.findByID({ ...all, collection: "brands", id: idOf(shop.brand) as number, req }) as Brand, currency = moneyThere(country)
  // Without the list of banks the rest of the page still helps.
  const banks = currency ? await askAs<{ banks: Bank[] }>(req, "receiving/banks", { currency }, 10_000).then((x) => x.banks, () => []) : []
  return { of, state, ...list, plan, banks, currency }
}
/** What a business of this country can choose from, with what it costs there. Every plan is for a shop with one seller; `terms.marketplace` says whether for a marketplace too. */
export const plansOffered = async (req: PayloadRequest, country: string) => (await askAs<{ plans: Plan[] }>(req, "plans/offered", { kind: "single", country: country.toUpperCase() })).plans
export type Rates = { rates: { base: string; currency: string; rate: number; at: string }[]; /** Without these, some plans can't be offered everywhere. */ missing: { base: string; currency: string }[] }
export const ratesSaid = (req: PayloadRequest) => askAs<Rates>(req, "plans/rates", {})
