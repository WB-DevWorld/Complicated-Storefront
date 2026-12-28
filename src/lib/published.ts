import { readFile, rename, writeFile } from "node:fs/promises"
import { hostname } from "node:os"
import { isDeepStrictEqual } from "node:util"
import { z } from "zod"
import { keepOwn } from "@/media/own"
import { addressesOf, fromFile, live, lostHosts, MOMO, type Storefront, storefrontSchema } from "./config"
import { needsDoor, withoutStopped } from "./door"
import { previewId } from "./preview"
import { open } from "./vault"

/**
 * Shop records published from the operator dashboard. The shop never waits for the dashboard and
 * never depends on it: it starts from its file, asks every few seconds, and keeps what it has when
 * the dashboard is away or sends something that doesn't fit. Without SETTINGS_URL, nothing here runs.
 */
const EVERY = 15_000, PATIENCE = 5_000, PICTURES = 10_000
const answerSchema = z.object({ storefronts: z.array(z.unknown()), drafts: z.array(z.unknown()).default([]), dashboard: z.url().transform((u) => new URL(u).origin).optional().catch(undefined) })
export type Answer = z.input<typeof answerSchema>

const idOf = (raw: unknown) => String((raw as { id?: unknown } | null)?.id ?? "")
const reasonOf = (error: unknown) => (error instanceof z.ZodError ? error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") : (error as Error).message).slice(0, 300)

/**
 * What a record may call for is decided on this server too, so a fault in the dashboard can't open
 * payment, send sign-ins elsewhere or give Medusa a key that isn't its own. Each kind of key has its
 * own ending. A shop in the file may also use the names the file gives it.
 */
type Role = "urlEnv" | "publishableKeyEnv" | "customerKeyEnv" | "edgeKeyEnv" | "privateKeyEnv" | "listsUrlEnv" | "listsKeyEnv" | "mailEnv" | "noticeKeyEnv" | "visitsUrlEnv"
const ENDS: Record<Role, RegExp> = { urlEnv: /^([A-Z0-9_]+_)?MEDUSA_URL$/, publishableKeyEnv: /^[A-Z0-9_]+_MEDUSA_KEY$/, customerKeyEnv: /^[A-Z0-9_]+_CUSTOMER_KEY$/, edgeKeyEnv: /^[A-Z0-9_]+_EDGE_KEY$/, privateKeyEnv: /^[A-Z0-9_]+_SIGNIN_KEY$/, listsUrlEnv: /^([A-Z0-9_]+_)?NEWSLETTER_URL$/, listsKeyEnv: /^([A-Z0-9_]+_)?NEWSLETTER_KEY$/, mailEnv: /^[A-Z0-9_]+_MAIL_PASSWORD$/, noticeKeyEnv: /^[A-Z0-9_]+_NOTICE_KEY$/, visitsUrlEnv: /^([A-Z0-9_]+_)?VISITS_URL$/ }
const namesIn = (s: Storefront | undefined): Record<Role, string | undefined> => ({ urlEnv: s?.medusa.urlEnv, publishableKeyEnv: s?.medusa.publishableKeyEnv, customerKeyEnv: s?.medusa.customerKeyEnv, edgeKeyEnv: s?.edgeKeyEnv, privateKeyEnv: s?.signIn && !("door" in s.signIn) ? s.signIn.privateKeyEnv : undefined, listsUrlEnv: s?.newsletter?.urlEnv, listsKeyEnv: s?.newsletter?.keyEnv, mailEnv: s?.orderEmails?.passwordEnv, noticeKeyEnv: s?.orderEmails?.noticeKeyEnv, visitsUrlEnv: s?.visitors?.urlEnv })
const rolesOf = (s: Storefront | undefined) => Object.entries(namesIn(s)) as [Role, string | undefined][]
/** One brand's alone. With another shop's Medusa key, a record would show that brand's products. The rest are the platform's, and shops may share them. */
const ALONE = { publishableKeyEnv: "_MEDUSA_KEY", customerKeyEnv: "_CUSTOMER_KEY", privateKeyEnv: "_SIGNIN_KEY", mailEnv: "_MAIL_PASSWORD" } as Partial<Record<Role, string>>
/** What a shop's own names begin with: shop `blue-door` has `BLUE_DOOR_MEDUSA_KEY`. */
const ownName = (id: string, end: string) => id.toUpperCase().replaceAll("-", "_") + end
/** The names a record may bring its own locked key for. Never an address: those are the server's. */
const hasOwn = (id: string, name: string) => ["_MEDUSA_KEY", "_CUSTOMER_KEY", "_SIGNIN_KEY", "_EDGE_KEY", "_NEWSLETTER_KEY", "_MAIL_PASSWORD", "_NOTICE_KEY"].some((end) => name === ownName(id, end))

/** Who has each name that only one shop may use: the file's shops, then the shop the name is made for, then whoever uses it first. */
function ownersOf(file: Storefront[], ids: string[], shops: Storefront[]) {
  const owners = new Map<string, Set<string>>(), ends = Object.values(ALONE)
  const used = (s: Storefront) => rolesOf(s).flatMap(([role, name]) => (name && ALONE[role] ? [name] : []))
  for (const s of file) for (const n of used(s)) owners.set(n, (owners.get(n) ?? new Set()).add(s.id))
  const first = (n: string, id: string) => { if (!owners.has(n)) owners.set(n, new Set([id])) }
  for (const id of ids) for (const end of ends) first(ownName(id, end), id)
  for (const s of shops) for (const n of used(s)) first(n, s.id)
  return owners
}
function rightKeys(s: Storefront, id: string, ours: Storefront | undefined, owners: Map<string, Set<string>>) {
  const theirs = namesIn(ours)
  for (const [role, name] of rolesOf(s)) {
    if (!name || name === theirs[role]) continue
    if (!ENDS[role].test(name)) throw new Error(`${name} is not a name this server accepts for ${role}`)
    if (ALONE[role] && owners.has(name) && !owners.get(name)!.has(id)) throw new Error(`${name} is another shop's key`)
  }
  // The password goes to whatever mail service the record names. So a record brings its shop's own password, or leaves the file's where the file sends it.
  const mail = s.orderEmails, had = ours?.orderEmails
  if (mail && mail.passwordEnv === had?.passwordEnv) {
    if (mail.host !== had.host || mail.port !== had.port || mail.from !== had.from) throw new Error(`${mail.passwordEnv} only goes to the mail service that this server's file names`)
  } else if (mail && mail.passwordEnv !== ownName(id, "_MAIL_PASSWORD")) throw new Error(`${mail.passwordEnv} is not this shop's own mail password, which is named ${ownName(id, "_MAIL_PASSWORD")}`)
}
/** Payment, how delivery is paid, sign-in, the newsletter, connections, order emails, visitor statistics, discount codes and what customers may do with a basket or an order follow the dashboard only for the shops named in SETTINGS_MAY_SELL, or for all with "*". Any other keeps its file's, and a new one is closed. */
const mayFollow = (id: string) => (process.env.SETTINGS_MAY_SELL ?? "").split(",").map((x) => x.trim()).some((x) => x === "*" || x === id)
/** In words, for the people who read the note in the dashboard. */
const HELD: Record<string, string> = { checkoutCountries: "Countries that may pay", payments: "Ways to pay", signIn: "Customer sign-in", newsletter: "Newsletter", medusa: "Connection to Medusa", edgeKeyEnv: "Key of the website in front", delivery: "Delivery", closed: "Open or closed", orderEmails: "Order emails", visitors: "Visitor statistics", discountCodes: "Discount codes", referrals: "Referral links" }
const guarded = (s: Storefront | undefined) => ({ checkoutCountries: s?.checkoutCountries ?? [], payments: s?.payments ?? [], signIn: s?.signIn, newsletter: s?.newsletter, ...(s ? { medusa: s.medusa, edgeKeyEnv: s.edgeKeyEnv, delivery: s.delivery } : {}) })
/** These came to the dashboard later. A dashboard that doesn't know them leaves them out, and then the file's stay. */
const LATER = ["orderEmails", "visitors", "discountCodes", "shareBasket", "buyAgain", "returnRequests", "quoteRequests", "buyerDetails", "referrals"] as const
/** The search's words came later too. A dashboard that leaves them out leaves the file's. */
const wordsFor = (s: Storefront, raw: unknown, ours: Storefront | undefined) => ((raw as { search?: unknown }).search === undefined && ours ? ours.search : s.search)
function hold(published: Storefront, raw: object, ours: Storefront | undefined): { shop: Storefront; held?: string } {
  const { mixedBy: _, days: __, closed: ___, ...paid } = published.delivery, may = mayFollow(published.id), notes: string[] = []
  const given = LATER.filter((k) => (raw as Record<string, unknown>)[k] !== undefined)
  const later = { orderEmails: ours?.orderEmails, visitors: ours?.visitors, discountCodes: ours?.discountCodes ?? false, shareBasket: ours?.shareBasket ?? false, buyAgain: ours?.buyAgain ?? false, returnRequests: ours?.returnRequests ?? false, quoteRequests: ours?.quoteRequests ?? false, buyerDetails: ours?.buyerDetails ?? false, referrals: ours?.referrals, ...(may ? Object.fromEntries(given.map((k) => [k, published[k]])) : {}) }
  const privacy = published.content.pages.some((p) => /^privacy(-policy)?$/.test(p.name))
  // The privacy page must say who is told about page views before anybody is.
  if (later.visitors && !isDeepStrictEqual(later.visitors, ours?.visitors) && !privacy) {
    later.visitors = ours?.visitors; notes.push("Shown, but visitors are not counted as asked: the shop needs a page named privacy first.")
  }
  // The same for remembering who sent a customer.
  if (later.referrals && !isDeepStrictEqual(later.referrals, ours?.referrals) && !privacy) {
    later.referrals = ours?.referrals; notes.push("Shown, but referral links are not followed as asked: the shop needs a page named privacy first.")
  }
  // What a country abroad needs, and which currency a payment company takes, follow the file alone too: an amount in the wrong money is nobody's agreement.
  // Customers type a password at the first and business details for the second, so only the file decides. The dashboard has no field for them. The same for remembering a campaign, and for a checkout that can't be paid.
  // Words that mean the same in the search ask for nobody's agreement: they open nothing.
  // A brand decides this for itself. A dashboard that doesn't know it leaves the file's in place.
  const access = (raw as { access?: unknown }).access === undefined ? ours?.access : published.access
  // The help page opens nothing by itself: its form needs the order emails, which have their own rule above.
  const support = (raw as { support?: unknown }).support === undefined ? ours?.support : published.support
  const s = { ...published, ...later, access, support, search: wordsFor(published, raw, ours), campaigns: ours?.campaigns, earlierShop: ours?.earlierShop, tradeRequests: ours?.tradeRequests, tryCheckout: ours?.tryCheckout ?? false, keepOrders: ours?.keepOrders ?? false, abroad: ours?.abroad ?? {}, payments: published.payments.map(({ currencies: _, chargedIn: __, ...p }) => { const own = ours?.payments.find((x) => x.provider === p.provider); return { ...p, ...(own?.currencies && { currencies: own.currencies }), ...(own?.chargedIn && { chargedIn: own.chargedIn }) } }), delivery: { ...paid, ...(ours?.delivery.mixedBy ? { mixedBy: ours.delivery.mixedBy } : {}), ...(ours?.delivery.days ? { days: ours.delivery.days } : {}), ...(ours?.delivery.closed ? { closed: ours.delivery.closed } : {}) } }
  // Money sent by hand reaches an account that this record doesn't name, so for whom it is taken is decided with the server's file alone.
  if (s.payments.some((p) => p.provider === MOMO) && !ours?.payments.some((p) => p.provider === MOMO)) {
    s.payments = s.payments.filter((p) => p.provider !== MOMO)
    if (may) notes.push("Shown, but without Mobile Money sent by hand: only the server's own file switches that on.")
  }
  // Closing needs no agreement, because it can only close. Opening what the file closed does.
  // The same for a sign-in that the platform stopped.
  const stopped = withoutStopped(s).signIn !== s.signIn ? { signIn: undefined } : {}
  const kept = { ...(may ? {} : { ...guarded(ours), closed: s.closed || (ours?.closed ?? false) }), ...stopped }
  const held = [...Object.entries(kept).filter(([k, v]) => !(k in stopped) && !isDeepStrictEqual(s[k as keyof Storefront], v)).map(([k]) => k), ...(may ? [] : given.filter((k) => !isDeepStrictEqual(published[k], s[k])))]
  if (held.length) notes.push(`Shown. ${[...new Set(held.map((k) => HELD[k] ?? k))].join(", ")}: the server still uses its own file for this. The platform owner lets it follow the dashboard by naming this shop in SETTINGS_MAY_SELL there.`)
  return { shop: { ...s, ...kept }, ...(notes.length ? { held: notes.join(" ") } : {}) }
}

/** A shop whose keys this server doesn't have would answer every visitor with an error. A key counts when it was typed here, or came locked with the record and opens. */
function needsKeys(s: Storefront, id: string, ours: Storefront | undefined) {
  needsDoor(s)
  const theirs = namesIn(ours), missing: string[] = []
  for (const [role, name] of rolesOf(s)) {
    if (!name || process.env[name]) continue
    // The file's own emails and statistics go without, as they always did.
    if (["mailEnv", "noticeKeyEnv", "visitsUrlEnv"].includes(role) && name === theirs[role]) continue
    const sealed = s.keys[name]
    if (!sealed) missing.push(name)
    else if (!hasOwn(id, name)) throw new Error(`${name} can't come from the dashboard: only a key named for this shop can, such as ${ownName(id, "_MEDUSA_KEY")}`)
    else open(id, name, sealed)
  }
  if (missing.length) throw new Error(`This server has no value for ${missing.join(", ")}`)
}
/** A draft can be looked at, never bought from, signed in to or found by a search engine. A closed shop's draft opens, so that staff can get it ready. */
export function asPreview(s: Storefront, origin: string): Storefront {
  return { ...s, id: previewId(s.id), preview: true, publicOrigin: origin, publicPath: `/${s.id}`, hosts: [new URL(origin).host], formerHosts: [], closed: false, edgeKeyEnv: undefined, checkoutCountries: [], payments: [], tryCheckout: false, signIn: undefined, newsletter: undefined, visitors: undefined, orderEmails: undefined, referrals: undefined, campaigns: undefined,
    seo: { ...s.seo, indexedCountries: [] }, media: { ...s.media, offline: false } }
}

/**
 * One bad record never holds back the others, and never takes a working shop away. The pages wait
 * while this runs, so each record is checked once, and an address is looked up instead of compared
 * with every other shop's.
 */
export function merge(file: Storefront[], now: Storefront[], answer: Pick<z.infer<typeof answerSchema>, "storefronts" | "drafts">, previewOrigin?: string) {
  const refused: Record<string, string> = {}, published = new Set<string>()
  const ours = new Map(file.map((s) => [s.id, s])), had = new Map(now.filter((s) => !s.preview).map((s) => [s.id, s]))
  const list = new Map(ours), taken = new Map(file.flatMap((s) => addressesOf(s).map((a) => [a, s.id] as const)))
  const put = (s: Storefront) => {
    const mine = addressesOf(s), clash = mine.find((a, i) => (taken.get(a) ?? s.id) !== s.id || mine.indexOf(a) !== i)
    if (clash) throw new Error(`Two storefronts share the same ${clash}`)
    const before = list.get(s.id)
    if (before) for (const a of addressesOf(before)) taken.delete(a)
    for (const a of mine) taken.set(a, s.id)
    list.delete(s.id); list.set(s.id, s) // Last in the list, as the newest.
  }
  const read = answer.storefronts.map((raw) => {
    const id = idOf(raw)
    try {
      const { shop, held } = hold(storefrontSchema.parse({ ...(raw as object), preview: false }), raw as object, ours.get(id))
      // Once more, because parts of the file's record are in it now.
      return { id, held, shop: storefrontSchema.parse(shop) }
    } catch (error) { return { id, error } }
  })
  const owners = ownersOf(file, [...file.map((s) => s.id), ...read.map((x) => x.id), ...answer.drafts.map(idOf)], read.flatMap((x) => x.shop ?? had.get(x.id) ?? []))
  for (const { id, shop, held, error } of read) {
    try {
      if (!shop) throw error
      rightKeys(shop, id, ours.get(id), owners)
      needsKeys(shop, id, ours.get(id))
      put(shop); published.add(id)
      if (held) refused[id] = held
    } catch (error) {
      refused[id] = reasonOf(error)
      const good = had.get(id)
      try { if (good) { put(good); if (!isDeepStrictEqual(good, ours.get(id))) published.add(id) } } catch { /* its address went to another shop: the file's record stays */ }
    }
  }
  if (previewOrigin) for (const raw of answer.drafts) {
    const id = idOf(raw)
    try { const draft = storefrontSchema.parse(raw), s = asPreview({ ...draft, search: wordsFor(draft, raw, ours.get(id)) }, previewOrigin); rightKeys(s, id, ours.get(id), owners); needsKeys(s, id, ours.get(id)); put(s) } catch (error) { refused[previewId(id)] = reasonOf(error) }
  }
  // Whoever uses a domain now has it. The shop that had it before stays open and only loses the redirect, whichever of the two was published last.
  for (const [id, hosts] of lostHosts([...list.values()])) {
    const s = list.get(id)!
    list.set(id, { ...s, formerHosts: s.formerHosts.filter((h) => !hosts.includes(h)) })
    refused[id] = [refused[id], `Shown, but ${hosts.join(", ")} doesn't lead here any more: another shop has that address.`].filter(Boolean).join(" ")
  }
  return { list: [...list.values()], refused, published }
}

type State = { tag?: string; said?: string }
const state: State = {}
const say = (event: string, more: object) => { const line = JSON.stringify({ event, ...more }); if (line !== state.said) console.error(line); state.said = line }

function use(raw: unknown) {
  const file = fromFile(), answer = answerSchema.parse(raw), { list, refused, published } = merge(file, live.list ?? [], answer, process.env.PREVIEW_ORIGIN)
  live.list = list
  live.own = new Set(file.map((s) => s.id))
  live.published = published
  live.dashboard = answer.dashboard
  live.refused = refused
  if (Object.keys(refused).length) say("settings_refused", { refused })
}

export async function ask(url: string, key: string, copy = process.env.SETTINGS_COPY) {
  const answer = await fetch(new URL("/published", url), {
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(PATIENCE),
    // The dashboard shows staff which records this shop could not use.
    headers: { authorization: `Bearer ${key}`, "x-refused": encodeURIComponent(JSON.stringify(live.refused ?? {})).slice(0, 4000), ...(state.tag ? { "if-none-match": state.tag } : {}) },
  })
  if (answer.status === 304) return
  if (!answer.ok) throw new Error(`the dashboard answered ${answer.status}`)
  const body: unknown = await answer.json()
  await Promise.race([keepOwn(body, live.list), new Promise((r) => setTimeout(r, PICTURES).unref())]).catch((error) => say("pictures_not_kept", { reason: (error as Error).message }))
  use(body)
  live.from = "dashboard"
  state.tag = answer.headers.get("etag") ?? undefined
  // For a restart while the dashboard is away. Written beside the old copy first, so a stop halfway leaves a whole one.
  // Several copies of the shop may share the folder, so each writes under its own name.
  if (copy) try { const mine = `${copy}.${hostname()}.new`; await writeFile(mine, JSON.stringify(body)); await rename(mine, copy) } catch (error) { say("settings_copy_failed", { reason: (error as Error).message }) }
}

export async function follow() {
  const { SETTINGS_URL: url, SETTINGS_KEY: key, SETTINGS_COPY: copy } = process.env
  if (!url || !key) return
  const round = async () => {
    try { await ask(url, key); return true } catch (error) { say("settings_unavailable", { reason: (error as Error).message }); return false }
  }
  // Whoever looks at a draft wants the one just saved, not the one of 15 seconds ago. One question at a time, and one more waiting at most. A slow dashboard gives them the draft from before.
  let running: Promise<unknown> = Promise.resolve(), queued: Promise<unknown> | undefined
  live.refresh = () => Promise.race([queued ??= running.then(() => { queued = undefined; return (running = round()) }), new Promise((r) => setTimeout(r, 2000).unref())])
  const next = () => void setTimeout(() => void round().finally(next), EVERY).unref()
  if (!(await round()) && copy) try { use(JSON.parse(await readFile(copy, "utf8"))); live.from = "copy" } catch { /* no copy yet: the file's records serve */ }
  next()
}
