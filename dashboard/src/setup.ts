import type { Journey, Mark } from "./journeys"
import { MARK } from "./starts"
import { type Step, stepLink, stepsOf } from "./todo"

/**
 * The way from an empty shop to one that customers can open, in the same five steps for everybody. It is
 * worked out from the shop's latest draft each time, so somebody can stop anywhere and go on tomorrow.
 * Only an address and a Medusa key are needed before a shop can be public; publish.ts asks for them.
 */
type Doc = Record<string, any>
export const PARTS = ["look", "pages", "links", "address", "publish"] as const
export type PartId = (typeof PARTS)[number]
export type Task = { id: string; say: string; why: string; done: boolean; /** There, with lines that still say what to write. */ begun?: boolean; /** The shop can't be public without it. */ needed?: boolean; /** Only the platform owner can do it. */ owners?: boolean; to: string; /** What a button here can begin by itself. */ begin?: Begin; /** It comes by itself, and nobody has to do anything. */ waits?: boolean }
export type Part = { id: PartId; name: string; say: string; help: string; tasks: Task[] }

/** The pages every shop is asked for, with the words a new one gets. The rest is for the shop's own people to write. */
export const PAGES = {
  delivery: { start: "delivery", title: { en: "Delivery", fr: "Livraison" } }, returns: { start: "delivery", title: { en: "Returns", fr: "Retours" } },
  privacy: { start: "privacy", title: { en: "Your privacy", fr: "Vos données" } }, contact: { start: "contact", title: { en: "Contact us", fr: "Nous contacter" } },
} as const
export type Begin = keyof typeof PAGES | "links"
export const isBegin = (x: unknown): x is Begin => x === "links" || (typeof x === "string" && Object.hasOwn(PAGES, x))

const WHY: Record<string, string> = {
  logo: "It stands at the top of every page and on emails.", icon: "Customers see it when they keep the shop on their phone.", contactDetails: "People buy sooner from a shop they can reach.", tagline: "It stands beside the name, and search engines show it.",
  delivery: "How long it takes, where you deliver and what it costs.", returns: "Until when something can come back, and who pays for it.", privacy: "What you keep about customers, and why. The law asks for it in many countries.", contact: "Where you are, when you are open and how to reach you.",
}
const has = (x: unknown) => JSON.stringify(x ?? "").includes(MARK)
/** Of a shop that its business opens by itself (opening.ts): its short name, whether Medusa has its place, and whether its account and plan are fine. */
export type Own = { key: string; made: boolean; money: boolean; /** Whether it has a way of delivery. Left out while nobody can say. */ delivery?: boolean; /** Where its products are written, and whether customers find any. Left out like the one above. */ products?: { done: boolean; to: string; /** Others sell there too. */ market: boolean } }
/** `docs`: the shop's pages as they are in the dashboard, also those too empty to be in the record. */
export function partsOf(record: Doc, shop: number, docs: { id: number; name?: string | null; body?: unknown; parts?: unknown }[], own?: Own): Part[] {
  const all = stepsOf(record, true), by = (test: (s: Step) => boolean) => all.filter(test), one = (s: Step, id: string, why: string, more: Partial<Task> = {}): Task => ({ id, say: s.say, why, done: s.done, to: stepLink(shop, s), ...more })
  const field = (name: string) => all.find((s) => s.field === name)!, said = (s: Step) => one(s, s.opening ?? s.field ?? s.say, WHY[s.opening ?? ""] ?? WHY.icon!)
  const pages = (Object.keys(PAGES) as (keyof typeof PAGES)[]).map((name): Task => {
    const step = all.find((s) => s.opening === name)!, doc = docs.find((d) => d.name === name || (name === "privacy" && d.name === "privacy-policy")), begun = Boolean(doc) && (has([doc!.body, doc!.parts]) || !step.done)
    return one(step, name, WHY[name]!, { done: step.done && !begun, begun, ...(doc ? { to: `/admin/collections/pages/${doc.id}` } : { begin: name }) })
  })
  const address = `/admin/collections/shops/${shop}#address`
  return [
    { id: "look", name: "Look and contact", say: "Make it look like your shop", help: "The design, the colours and how customers reach you. You can change all of it later.", tasks: [
      { id: "design", say: "Choose the design and the colours", why: "Seven designs, each with a picture. Your colours work with all of them.", done: Boolean(record.brand?.primary && record.brand?.accent && record.brand?.header), needed: true, to: `/admin/collections/shops/${shop}#look:look__design` },
      ...by((s) => s.tab === "look").map(said)] },
    { id: "pages", name: "Pages", say: "Write the pages customers look for", help: "Each page begins with lines that say what to write there. Put your own words in their place.", tasks: pages },
    { id: "links", name: "Home page and links", say: "Arrange the home page, and link your pages", help: "What customers see first, and how they find the rest.", tasks: [
      one(field("content__home"), "home", "Choose what stands on it: a banner, new products, your categories. Without this it shows your products."),
      one(field("content__footer"), "links", "Customers look for delivery, returns and contact at the bottom of a page. This makes a menu there from the pages you have.", all.find((s) => s.field === "content__footer")!.done || !docs.length ? {} : { begin: "links" }),
      one(field("search__homeTitle"), "search", "This is what people read in Google before they come."),
      ...by((s) => Boolean(s.locale) && s.tab === "words").map((s) => one(s, `in-${s.locale}`, "Customers who read this language see gaps otherwise.")),
    ] },
    own ? { id: "address", name: "Address and money", say: "Say where your money goes", help: "Your shop has its address already. It opens as soon as it knows where to send your money.", tasks: [
      { id: "address", say: "The shop has its address", why: "You can use a web domain of your own later, under Domains.", done: Boolean(record.publicOrigin && record.hosts?.length), needed: true, waits: true, to: address },
      { id: "key", say: "The shop has its place for products and orders", why: "We make it for you. That takes about a minute.", done: own.made, needed: true, waits: true, to: address },
      { id: "money", say: "Add the account that your money goes to", why: "A bank account or a Mobile Money wallet. Until then nobody can pay, so the shop can't open.", done: own.money, needed: true, to: `/admin/money?shop=${own.key}` },
      ...(own.products ? [{ id: "products", say: "Add your first products", why: own.products.market ? "Your own, if you sell here yourself. Sellers bring theirs." : "Until then customers find nothing to buy.", done: own.products.done, to: own.products.to }] : []),
      ...(own.delivery === undefined ? [] : [{ id: "delivery", say: "Say where you deliver, and what it costs", why: `Customers can't order before there is a way for it to reach them.${own.products && !own.products.done ? " It shows in the shop once your first product does." : ""}`, done: own.delivery, to: `/admin/delivery?shop=${own.key}` }]),
    ] } : { id: "address", name: "Address and products", say: "Give it an address and its products", help: "The platform owner does this part. The shop can't open without the first two.", tasks: [
      { id: "address", say: "Give the shop its address", why: "Where customers find it.", done: Boolean(record.publicOrigin && record.hosts?.length), needed: true, owners: true, to: address },
      one(all.find((s) => s.to === "/admin/collections/keys/create")!, "key", "It brings the shop's products, prices and stock from Medusa.", { needed: true, owners: true }),
      one(field("selling__checkoutCountries"), "countries", "This can wait. Until then customers can look, and can't pay.", { owners: true }),
    ] },
    { id: "publish", name: "Publish", say: "Look at it once more, and publish", help: "Nobody sees anything until you publish.", tasks: [] },
  ]
}
/** What this person can still do in a part. The platform owner's tasks are nobody else's. */
export const leftIn = (part: Part, owner: boolean) => part.tasks.filter((t) => !t.done && !t.waits && (owner || !t.owners))
/** Where to go on: the first part with something for this person, or publishing. */
export const nextOf = (parts: Part[], owner: boolean): PartId => parts.find((p) => leftIn(p, owner).length)?.id ?? "publish"
export const setupLink = (shop: number | string, step?: PartId) => `/admin/setup?${new URLSearchParams({ shop: String(shop), ...(step ? { step } : {}) })}`

/** For the steps on top of the page. */
export function setupJourney(parts: Part[], at: PartId, shop: number | string, { open, owner, blocked, finished }: { open: boolean; owner: boolean; /** Publishing waits for somebody else. */ blocked: boolean; /** Customers see everything there is. */ finished: boolean }): Journey {
  const part = parts.find((p) => p.id === at)!, wait = (blocked && at === "publish") || (at === "address" && !owner && part.tasks.some((t) => !t.done) && !leftIn(part, owner).length), over = finished && at === "publish"
  const mark = (p: Part): Mark => (p.id === at ? "now" : p.id === "publish" ? (open ? "done" : "left") : p.tasks.every((t) => t.done) ? "done" : "left")
  return { steps: parts.map((p) => ({ name: p.name, mark: mark(p), to: setupLink(shop, p.id) })), say: over ? "Customers see everything you made" : part.say, short: part.name, help: over ? "Change something, and it waits here until you publish again." : open && at === "publish" ? "Customers see your changes once you publish them." : part.help, ...(over ? { turn: "none" as const, who: "Nobody has to do anything" } : wait ? { turn: "other" as const, who: "The platform owner’s turn" } : { turn: "you" as const, who: "Your turn" }) }
}
