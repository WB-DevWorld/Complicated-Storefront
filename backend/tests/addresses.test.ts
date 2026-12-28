// Every address of the back end, asked for one shop with what belongs to the other. A new address needs its line here.
import { randomUUID } from "node:crypto"
import { RequestMethod } from "@nestjs/common"
import { METHOD_METADATA, PATH_METADATA } from "@nestjs/common/constants.js"
import { ModulesContainer } from "@nestjs/core"
import { afterAll, beforeAll, expect, it } from "vitest"
import { AREAS } from "../src/platform/database.js"
import { newBusinessId, newId, newPlaceId, newStoreId } from "../src/platform/index.js"
import { Registry } from "../src/registry/index.js"
import { BY_SELLER, same, SECRET, SELLER, twoShops } from "./two-shops.js"

let two: Awaited<ReturnType<typeof twoShops>>
beforeAll(async () => { two = await twoShops() })
afterAll(() => two.on.stop())

const shop = "north", person = { id: 7, name: "Efua Helper" }, page = 1, days = 30, day = new Date().toISOString().slice(0, 10)
/** The smallest WebP picture. */
const DOT = "UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA"
type Theirs = { ref: string; entry: string; code: string; want: number; message: number; trade: string; order: string; channel: string; business: string; store: string; place: string; helper: string; app: string; invitation: number; dispute: string; rating: string; letter: string; picture: string; bought: string; link: number; seller: string; payout: string; correction: string; part: string; parcel: string; back: string; loose: string; offer: string; option: string; trip: string; account: string; charge: string; asked: number }
/** Ids that nobody has. */
const NOBODY: Theirs = { ref: "ZZZZZZZZ", entry: randomUUID(), code: "NOBODY99", want: 999_999, message: 999_999, trade: randomUUID(), order: "nobody", channel: "sc_nobody", business: newBusinessId(), store: newStoreId(), place: newPlaceId(), helper: randomUUID(), app: `app_${randomUUID()}`, invitation: 999_999, dispute: newId("dsp"), rating: newId("rat"), letter: "dispute|nobody", picture: newId("pic"), bought: "order-nobody", link: 999_999, seller: newPlaceId(), payout: randomUUID(), correction: randomUUID(), part: newId("prt"), parcel: newId("pcl"), back: newId("rtn"), loose: "nobody", offer: newId("off"), option: newId("dlo"), trip: newId("dlv"), account: newId("rcv"), charge: newId("chg"), asked: 999_999 }
const once = same(), staff = { ...person, account: "acc-efua", platform: true }, seller = { id: SELLER.north, name: "Hello" }, buyer = { shop, email: "somebody@example.com" }, number = randomUUID(), mine = () => ({ store: two.whom.north.store }), GHS = "GHS", why = "Because", pieces = [{ line: "line-north", pieces: 1 }], way = { name: "Next day", description: null, way: "next-day", country: "GH", regions: [], currency: "GHS", price: 1, freeFrom: null, live: true }
const own = () => ({ business: two.whom.north.business }), bank = { currency: "GHS", bank: "MTN", account: "0244000111" }
/** The dashboard has asked the area `sellers` whether the person works at the place, so a place stands for who asks. */
const here = () => ({ place: two.made.north.place })

/**
 * `with`: names something by its id. North asks with south's, and with one that nobody has: both must hear the same.
 * `plain`: names only the shop, and must hear nothing of the other. `whole`: for no single shop, and why.
 */
const LINES: Record<string, { with: (x: Theirs) => object } | { plain: object } | { taken: (x: Theirs) => object } | { whole: string }> = {
  "GET healthz": { whole: "Says only whether it runs" },
  "POST medusa/notices": { whole: "Medusa proves itself with its signature. The order is asked from Medusa again (tests/sales.test.ts)" },
  "POST registry/listed": { whole: "The dashboard names every brand and shop at once. A store never moves between businesses (tests/listed.test.ts)" },
  "POST registry/mine": { plain: { name: "Efua" } }, "POST registry/businesses": { with: () => ({ find: "", page: 1 }) }, "POST registry/here": { with: ({ store }) => ({ at: { store } }) }, "POST registry/people": { with: ({ store }) => ({ at: { store } }) }, "POST registry/people/give": { with: ({ store, helper }) => ({ at: { store }, person: helper, holds: { owner: true } }) },
  "POST registry/people/take": { with: ({ store, helper }) => ({ at: { store }, person: helper }) }, "POST registry/people/invite": { with: ({ store }) => ({ name: "Efua", at: { store }, holds: { owner: true }, note: "" }) }, "POST registry/people/withdraw": { with: ({ store, link }) => ({ at: { store }, id: link }) },
  "POST registry/invitation/look": { with: () => ({ token: "x".repeat(43) }) }, "POST registry/invitation/accept": { with: () => ({ name: "Efua", token: "x".repeat(43) }) }, "POST registry/ours": { with: ({ business }) => ({ business, ours: true }) }, "POST registry/ours/among": { whole: "Says of any store only whether it is the platform owner's own (tests/people.test.ts)" }, "POST registry/staff": { with: ({ helper }) => ({ person: helper, rights: ["sellers.see"] }) },
  "POST measuring/add": { whole: "The visits of every shop. Whose each row is comes from its shop" }, "POST measuring/carry": { whole: "The same, moved once" },
  "POST service/carry": { whole: "Every shop's lists, moved once and never over what is there" }, "POST partners/carry": { whole: "The same" },
  "POST service/history": { whole: "The dashboard keeps the history of every shop" }, "POST service/history/taken": { whole: "The same" }, "POST partners/history": { whole: "The same" }, "POST partners/history/taken": { whole: "The same" },
  "POST search/turn": { whole: "The shop's server names every store it may read" }, "POST search/goods": { whole: "What every visitor of a store may see, and only for the server whose turn it is" }, "POST search/done": { whole: "The same" },
  "POST search/search": { whole: "Goes over all the stores that the asking page names, and holds only what every visitor may see. No other store is ever answered (tests/search.test.ts)" }, "POST search/compare": { whole: "The same" },
  "POST search/markets": { whole: "The shop's server names the stores it serves, and hears which have several sellers. Every visitor sees that" }, "POST search/seller": { whole: "What stands on the seller's public page: name, address and joining day. A place of another store is answered like none (tests/search.test.ts)" },
  "POST measuring/report": { plain: { shop, days } }, "POST measuring/reads": { plain: { shop, days } }, "POST measuring/sold": { plain: { shops: [{ shop, days, least: 1 }] } }, "POST measuring/all": { plain: { shop } },
  "POST insight/profit": { with: ({ channel }) => ({ channel, shop, from: "2026-12-01", before: "2026-12-31" }) },
  "POST insight/goods": { with: ({ channel }) => ({ channel, shop, from: "2026-12-01", before: "2026-12-27", asked: [] }) },
  "POST insight/goods/here": { with: ({ store }) => ({ at: { store }, from: "2026-12-01", before: "2026-12-27" }) },
  "POST privacy/find": { with: ({ helper }) => ({ of: { shop: null, emails: ["kofi@example.com"], phones: [], person: helper } }) }, "POST privacy/erase": { with: ({ helper }) => ({ of: { shop: null, emails: ["kofi@example.com"], phones: [], person: helper }, by: person, prints: Object.fromEntries(["service", "messages", "partners", "sellers", "parts", "registry", "opening", "joining"].map((k) => [k, "0".repeat(64)])) }) },
  "POST marketing/spending/write": { taken: ({ entry }) => ({ id: entry, channel: "sc_north", source: "x", medium: null, name: null, firstDay: day, lastDay: day, currency: "GHS", amount: 1, by: "7" }) },
  "POST marketing/spending/take-back": { with: ({ entry }) => ({ channel: "sc_north", id: entry, by: "7" }) }, "POST marketing/spending/list": { plain: { channel: "sc_north" } },
  "POST ledger/balances": { with: ({ store }) => ({ at: { store } }) }, "POST ledger/statement": { with: ({ seller: place }) => ({ at: { place } }) }, "POST ledger/payouts": { with: ({ seller: place }) => ({ at: { place } }) },
  "POST ledger/payouts/propose": { with: ({ seller: place }) => ({ ...mine(), id: number, place, currency: GHS }) }, "POST ledger/payouts/approve": { with: ({ payout }) => ({ ...mine(), id: payout }) }, "POST ledger/payouts/paid": { with: ({ payout }) => ({ ...mine(), id: payout, reference: "BANK" }) }, "POST ledger/payouts/stop": { with: ({ payout }) => ({ ...mine(), id: payout, why }) },
  "POST ledger/corrections": { with: ({ store }) => ({ store }) }, "POST ledger/corrections/ask": { with: ({ seller: place }) => ({ ...mine(), id: number, place, currency: GHS, amount: 5, why }) }, "POST ledger/corrections/decide": { with: ({ correction }) => ({ ...mine(), id: correction, yes: true }) },
  "POST ledger/rules": { with: ({ store }) => ({ store }) }, "POST ledger/rules/set": { with: ({ store }) => ({ store, rules: {} }) }, "POST ledger/compared": { with: () => ({}) }, "POST ledger/compared/explain": { with: () => ({ id: "1", words: why }) },
  "POST medusa/quotes": { whole: "For Medusa's payment module, with a key of its own. Whose the basket is comes from its sales channel (tests/parts.test.ts)" }, "POST parts/history": { whole: "The dashboard keeps the history of every shop" }, "POST parts/history/taken": { whole: "The same" },
  "POST parts/list": { with: ({ store }) => ({ at: { store }, view: "all" }) }, "POST parts/one": { with: ({ part }) => ({ at: mine(), part }) }, "POST parts/troubles": { with: ({ store }) => ({ at: { store } }) }, "POST parts/return-days": { with: ({ store }) => ({ at: { store }, days: 1 }) },
  "POST parts/send": { with: ({ part }) => ({ at: mine(), part, lines: pieces, carrier: null, tracking: null }) }, "POST parts/arrived": { with: ({ parcel }) => ({ at: mine(), parcel }) }, "POST parts/came-back": { with: ({ parcel }) => ({ at: mine(), parcel, why }) },
  "POST parts/returns/ask": { with: ({ part }) => ({ at: mine(), part, lines: pieces, reason: "mind" }) }, "POST parts/returns/decide": { with: ({ back }) => ({ at: mine(), return: back, to: "agree", answer: null }) }, "POST parts/returns/received": { with: ({ back }) => ({ at: mine(), return: back, delivery: false }) },
  "POST parts/refund": { with: ({ part }) => ({ at: mine(), part, goods: 1, delivery: 0 }) }, "POST parts/cancel": { with: ({ part }) => ({ at: mine(), part }) }, "POST parts/claim": { with: ({ part, loose }) => ({ at: mine(), part, refund: loose }) },
  "POST parts/customer/look": { with: ({ part }) => ({ shop, order: part === two.made.south.part ? "order-south" : "order-nobody" }) }, "POST parts/customer/return": { with: ({ part }) => ({ shop, order: "order-south", part, lines: pieces, reason: "mind", key: number }) },
  "POST delivery/history": { whole: "The dashboard keeps the history of every shop" }, "POST delivery/history/taken": { whole: "The same" },
  "POST delivery/options": { with: ({ store }) => ({ at: { store } }) }, "POST delivery/options/save": { with: ({ option }) => ({ at: mine(), id: option, place: two.made.north.seller, ...way }) }, "POST delivery/carriers": { with: ({ store }) => ({ at: { store } }) }, "POST delivery/carriers/set": { with: ({ seller: place }) => ({ at: mine(), place, channel: null }) },
  "POST delivery/trips": { with: ({ part }) => ({ at: mine(), view: "all", part }) }, "POST delivery/trips/book": { with: ({ part }) => ({ at: mine(), part }) }, "POST delivery/trips/again": { with: ({ trip }) => ({ at: mine(), trip }) }, "POST delivery/trips/cancel": { with: ({ trip }) => ({ at: mine(), trip }) },
  "POST catalogue/list": { get plain() { return here() } }, "POST catalogue/one": { with: ({ offer }) => ({ ...here(), offer }) }, "POST catalogue/make": { get plain() { return { ...here(), person: seller, currency: "GHS", language: "en", what: { name: "Pot" } } } },
  "POST catalogue/save": { with: ({ offer }) => ({ ...here(), person: seller, offer, revision: 2, what: { name: "Taken over" } }) }, "POST catalogue/move": { with: ({ offer }) => ({ ...here(), person: seller, offer, revision: 2, to: "end" }) },
  "POST catalogue/waiting": { plain: { shop } }, "POST catalogue/look": { with: ({ offer }) => ({ shop, offer }) }, "POST catalogue/decide": { with: ({ offer }) => ({ shop, person, offer, revision: 2, release: true }) },
  "POST catalogue/own": { with: ({ store }) => ({ store }) }, "POST catalogue/own/release": { with: ({ store, offer }) => ({ store, name: "Efua", offer, revision: 2 }) },
  "POST catalogue/history": { whole: "The dashboard keeps the history of every shop" }, "POST catalogue/history/taken": { whole: "The same" },
  "POST partners/list": { plain: { shop } }, "POST partners/make": { plain: { shop, person, name: "Esi", code: "ESI2345" } },
  "POST partners/change": { with: ({ code }) => ({ shop, person, code, name: "Taken over" }) }, "POST partners/remove": { with: ({ code }) => ({ shop, person, code }) },
  "POST partners/report": { with: ({ channel }) => ({ shop, channel, unmarked: true, from: "2026-12-01T00:00:00Z" }) },
  "POST partners/earnings": { with: ({ channel }) => ({ shop, channel, unmarked: true }) }, "POST partners/terms": { with: ({ code }) => ({ shop, person, code, from: day, rate: 500, waitingDays: 1 }) },
  "POST partners/decide": { with: ({ code }) => ({ shop, channel: "sc_north", unmarked: true, person, code, items: [{ order: "south", state: "ready", step: 1, base: 1000, rate: 500, amount: 50, do: "approve" }] }) },
  "POST partners/hand-on": { with: ({ code }) => ({ shop, channel: "sc_north", unmarked: true, person, code, currency: "GHS", amount: 50, upTo: "9", reference: "ACC-1" }) },
  "POST service/ask": { with: ({ ref }) => ({ do: "look", shop, ref }) }, "POST service/mails": { plain: { shops: [shop] } },
  "POST joining/ask": { plain: { do: "look", shop } }, "POST joining/list": { plain: { shop } }, "POST joining/one": { with: ({ asked }) => ({ shop, id: asked }) }, "POST joining/takes": { plain: { shop, person, sell: true, store: true } }, "POST joining/answer": { with: ({ asked }) => ({ shop, person, id: asked, do: "yes" }) },
  "POST joining/stores": { whole: "Whoever wants a store of their own asks the platform, whatever shop they were in. The dashboard shows it to the platform's owner alone" }, "POST joining/history": { whole: "The dashboard keeps the history of every shop" }, "POST joining/history/taken": { whole: "The same" },
  "POST service/trade/ask": { with: ({ trade }) => ({ do: "look", shop, request_id: trade }) }, "POST service/trade/list": { plain: { shop, find: SECRET } }, "POST service/trade/one": { with: ({ trade }) => ({ shop, id: trade }) }, "POST service/trade/act": { with: ({ trade }) => ({ shop, id: trade, person, do: "again" }) }, "POST service/trade/all": { plain: { shop } },
  "POST orders/list": { with: ({ channel }) => ({ channel, shop, unmarked: false, list: "sheet" }) }, "POST orders/one": { with: ({ order }) => ({ channel: "sc_north", shop, unmarked: true, id: order }) },
  "POST messages/add": { whole: "Writes one email for the shop it names, and answers only that it is kept (tests/messages.test.ts)" },
  "POST service/requests": { plain: { shop, person: 7, view: "waiting", page, find: SECRET } }, "POST service/requests/next": { with: ({ ref }) => ({ shop, person: 7, after: ref, view: "waiting" }) }, "POST service/requests/stands": { with: ({ ref }) => ({ shop, ref }) },
  "POST service/requests/pulse": { plain: { shop, hours: null } }, "POST service/requests/one": { with: ({ ref }) => ({ shop, ref }) }, "POST service/requests/act": { with: ({ ref }) => ({ shop, ref, person, body: { do: "remove" } }) }, "POST service/requests/all": { plain: { shop } },
  "POST service/wants": { plain: { shop, view: "open", page, find: SECRET, most: 50 } }, "POST service/wants/next": { with: ({ want }) => ({ shop, after: want, view: "open" }) }, "POST service/wants/stands": { with: ({ want }) => ({ shop, id: want }) },
  "POST service/wants/one": { with: ({ want }) => ({ shop, id: want }) }, "POST service/wants/act": { with: ({ want }) => ({ shop, id: want, person, body: { do: "step", step: "declined" } }) }, "POST service/wants/write-down": { plain: { shop, person, country: "gh", body: { title: "Red paint", name: "Esi", phone: "+233200000001", channel: "phone", quantity: 1 } } },
  "POST receiving/banks": { whole: "The banks of a country, for everybody the same (tests/receiving.test.ts)" }, "POST receiving/look": { with: ({ place }) => ({ place, ...bank }) }, "POST receiving/add": { with: ({ place }) => ({ place, ...bank, nameThere: "Hello" }) },
  "POST receiving/list": { with: ({ place }) => ({ place }) }, "POST receiving/choose": { with: ({ place, account }) => ({ place, account }) }, "POST receiving/take-back": { with: ({ place }) => ({ place }) },
  "POST receiving/main": { with: ({ business }) => ({ business, currency: GHS }) }, "POST receiving/status": { with: ({ account }) => ({ ...own(), account, status: "stopped" }) }, "POST receiving/waiting": { with: () => ({}) },
  "POST plans/offered": { plain: { kind: "single", country: "GH" } }, "POST plans/of": { with: ({ store }) => ({ store }) }, "POST plans/choose": { with: ({ store }) => ({ store, plan: two.plan }) }, "POST plans/limits": { with: ({ store }) => ({ ...own(), store }) },
  "POST plans/rates": { with: () => ({}) }, "POST plans/rate": { with: () => ({ base: "USD", currency: GHS, rate: 12 }) }, "POST plans/give": { with: ({ store }) => ({ ...own(), store, plan: two.plan }) }, "POST plans/all": { with: () => ({}) },
  "POST plans/make": { with: () => ({ name: "Other", words: "", terms: { currency: GHS, price: 0, percent: 0, fixed: 0, trialDays: 0, marketplace: false, limits: { products: null, people: null, domains: null } } }) }, "POST plans/change": { with: () => ({ plan: two.plan, words: "For all" }) }, "POST plans/settle": { with: ({ charge }) => ({ ...own(), charge, how: "waived", why }) },
  "POST opening/free": { whole: "Says only whether a short name is taken, like the address itself" }, "POST opening/business": { whole: "The dashboard names a brand, and hears its business (tests/opening.test.ts)" }, "POST opening/find": { get plain() { return { ...own(), key: "south" } } },
  "POST opening/begin": { taken: () => ({ ...own(), key: "south", name: "Taken over", kind: "single", plan: two.plan }) }, "POST opening/state": { with: ({ store }) => ({ ...own(), store }) }, "POST opening/connection": { with: ({ store }) => ({ store }) }, "POST opening/again": { with: ({ store }) => ({ ...own(), store }) },
  "POST opening/open": { with: ({ store }) => ({ store, address: "https://north.example.com" }) }, "POST opening/pause": { with: ({ store }) => ({ store }) }, "POST opening/waiting": { with: () => ({}) }, "POST opening/stuck": { with: () => ({}) },
  "POST sellers/history": { whole: "The dashboard keeps the history of every shop" }, "POST sellers/history/taken": { whole: "The same" },
  "POST sellers/store/which": { plain: { shops: [shop] } }, "POST sellers/store/list": { plain: { shop } }, "POST sellers/store/settings": { plain: { shop, person: staff, commission: 900 } }, "POST sellers/store/terms": { plain: { shop, person: staff, words: "New", lawyer: true } }, "POST sellers/store/invite": { plain: { shop, person: staff } },
  "POST sellers/store/one": { with: ({ app }) => ({ shop, id: app }) }, "POST sellers/store/withdraw": { with: ({ invitation }) => ({ shop, person: staff, invitation }) },
  "POST sellers/store/decide": { with: ({ app }) => ({ shop, person: staff, id: app, do: "approve" }) }, "POST sellers/store/limits": { with: ({ app }) => ({ shop, person: staff, id: app, limits: "lifted" }) },
  "POST sellers/store/disputes": { plain: { shop } }, "POST sellers/store/dispute": { with: ({ dispute }) => ({ shop, id: dispute }) }, "POST sellers/store/judge": { with: ({ dispute }) => ({ shop, person: staff, id: dispute, amount: 1, reason: why }) }, "POST sellers/store/say": { with: ({ dispute }) => ({ shop, person: staff, id: dispute, words: why }) },
  "POST sellers/store/picture": { with: ({ dispute, picture }) => ({ shop, id: dispute, picture }) }, "POST sellers/store/picture-drop": { with: ({ dispute, picture }) => ({ shop, person: staff, id: dispute, picture }) },
  "POST sellers/customer/dispute/picture": { with: ({ dispute, picture }) => ({ ...buyer, dispute, picture }) }, "POST sellers/customer/dispute/picture/add": { with: ({ dispute }) => ({ ...buyer, dispute, data: DOT }) }, "POST sellers/customer/dispute/picture/drop": { with: ({ dispute, picture }) => ({ ...buyer, dispute, picture }) },
  "POST sellers/mine/picture": { with: ({ app, dispute, picture }) => ({ person: seller, id: app, dispute, picture }) }, "POST sellers/mine/picture-add": { with: ({ app, dispute }) => ({ person: seller, id: app, dispute, data: DOT }) }, "POST sellers/mine/picture-drop": { with: ({ app, dispute, picture }) => ({ person: seller, id: app, dispute, picture }) },
  "POST sellers/store/letter": { with: ({ dispute, letter }) => ({ shop, person: staff, id: dispute, key: letter, do: "told" }) }, "POST sellers/store/ratings": { plain: { shop } }, "POST sellers/store/read": { with: ({ rating }) => ({ shop, person: staff, id: rating, what: "words", text: SECRET, reason: "insult" }) },
  "POST sellers/customer/order": { with: ({ bought: order }) => ({ ...buyer, order }) }, "POST sellers/customer/dispute/open": { with: ({ part }) => ({ ...buyer, part, about: "late", words: why, country: "gh", lang: "en" }) }, "POST sellers/customer/dispute/act": { with: ({ dispute }) => ({ ...buyer, dispute, do: "withdraw" }) },
  "POST sellers/customer/rate": { with: ({ part }) => ({ ...buyer, part, stars: 1 }) }, "POST sellers/customer/unrate": { with: ({ part }) => ({ ...buyer, part }) }, "POST sellers/customer/ratings": { with: ({ place }) => ({ shop, place }) },
  // For whoever sells: a person of north, and not of a shop.
  "POST sellers/mine/look": { whole: "Whoever has a link may read whose it is. It is as long as a key (tests/sellers.test.ts)" }, "POST sellers/mine/accept": { whole: "The same" }, "POST sellers/mine/list": { plain: { person: seller } },
  "POST sellers/mine/one": { with: ({ app }) => ({ person: seller, id: app }) }, "POST sellers/mine/save": { with: ({ app }) => ({ person: seller, id: app, details: { name: "Taken over" } }) }, "POST sellers/mine/agree": { with: ({ app }) => ({ person: seller, id: app, terms: 1 }) },
  "POST sellers/mine/send": { with: ({ app }) => ({ person: seller, id: app, offer: { commission: 1000, payout_days: 7, new_payout_days: 14, new_days: 90 } }) }, "POST sellers/mine/act": { with: ({ app }) => ({ person: seller, id: app, do: "leave" }) },
  "POST sellers/mine/disputes": { with: ({ app }) => ({ person: seller, id: app }) }, "POST sellers/mine/dispute": { with: ({ app, dispute }) => ({ person: seller, id: app, dispute }) }, "POST sellers/mine/answer": { with: ({ app, dispute }) => ({ person: seller, id: app, dispute, do: "accept" }) },
  "POST sellers/mine/ratings": { with: ({ app }) => ({ person: seller, id: app }) }, "POST sellers/mine/reply": { with: ({ app, rating }) => ({ person: seller, id: app, rating, words: why }) },
}
/** More that one address can do. */
const MORE: [string, (x: Theirs) => object][] = [
  ["orders/one", ({ channel, order }) => ({ channel, shop, unmarked: true, id: order })],
  ["receiving/choose", ({ place }) => ({ place, account: two.made.north.account })], ["receiving/choose", ({ account }) => ({ place: two.made.north.place, account })], ["opening/begin", ({ business }) => ({ business, key: "north-two", name: "Theirs", kind: "single", plan: two.plan })],
  // In its own store, but the invitation is the other shop's.
  ["registry/people/withdraw", ({ link }) => ({ at: { store: two.whom.north.store }, id: link })],
  ...["business", "place"].flatMap((kind): [string, (x: Theirs) => object][] => { const at = (x: Theirs) => ({ [kind]: x[kind as "business" | "place"] }); return [["registry/here", (x) => ({ at: at(x) })], ["registry/people", (x) => ({ at: at(x) })], ["registry/people/give", (x) => ({ at: at(x), person: x.helper, holds: { rights: ["offers.see"] } })], ["registry/people/take", (x) => ({ at: at(x), person: x.helper })], ["registry/people/invite", (x) => ({ name: "Efua", at: at(x), holds: { rights: ["offers.see"] }, note: "" })]] }),
  ["partners/earnings", ({ code }) => ({ shop, channel: "sc_north", unmarked: true, code })],
  ...["write", "rate", "leave"].map((what): [string, (x: Theirs) => object] => ["service/ask", ({ ref }) => ({ do: what, shop, ref, ...(what === "write" ? { same: once, words: "Hello" } : what === "rate" ? { helped: false } : {}) })]),
  ["service/ask", ({ message }) => ({ do: "take", shop, message })], ["service/ask", ({ message }) => ({ do: "mailed", shop, message, sent: true })], ["service/ask", ({ want }) => ({ do: "back", shop, want, country: "gh", words: { en: "Here", fr: "Ici" } })],
  // Their own application, or their own dispute, with something of the other.
  ["sellers/mine/dispute", ({ dispute }) => ({ person: seller, id: two.made.north.app, dispute })], ["sellers/mine/answer", ({ dispute }) => ({ person: seller, id: two.made.north.app, dispute, do: "accept" })], ["sellers/mine/reply", ({ rating }) => ({ person: seller, id: two.made.north.app, rating, words: why })],
  ["sellers/store/picture", ({ picture }) => ({ shop, id: two.made.north.dispute, picture })], ["sellers/customer/dispute/picture", ({ picture }) => ({ ...buyer, dispute: two.made.north.dispute, picture })], ["sellers/customer/dispute/picture/drop", ({ picture }) => ({ ...buyer, dispute: two.made.north.dispute, picture })],
  ["sellers/mine/picture", ({ dispute, picture }) => ({ person: seller, id: two.made.north.app, dispute, picture })], ["sellers/mine/picture-drop", ({ picture }) => ({ person: seller, id: two.made.north.app, dispute: two.made.north.dispute, picture })], ["sellers/mine/picture-add", ({ dispute }) => ({ person: seller, id: two.made.north.app, dispute, data: DOT })],
  ["sellers/store/letter", ({ letter }) => ({ shop, person: staff, id: two.made.north.dispute, key: letter, do: "told" })],
  ["parts/list", ({ seller: place }) => ({ at: { place }, view: "all" })], ["parts/one", ({ seller: place, part }) => ({ at: { place }, part })], ["parts/refund", ({ store, part }) => ({ at: { store }, part, goods: 1, delivery: 0 })], ["parts/claim", ({ loose }) => ({ at: mine(), part: two.made.north.part, refund: loose })],
  ["delivery/options", ({ seller: place }) => ({ at: mine(), place })], ["delivery/options/save", ({ seller: place }) => ({ at: mine(), id: null, place, ...way })], ["delivery/options/save", ({ store, seller: place }) => ({ at: { store }, id: null, place, ...way })], ["delivery/carriers/set", ({ store, seller: place }) => ({ at: { store }, place, channel: null })], ["delivery/trips", ({ seller: place }) => ({ at: { place }, view: "all" })], ["delivery/trips/cancel", ({ store, trip }) => ({ at: { store }, trip })],
  ["catalogue/own/release", ({ offer }) => ({ ...mine(), name: "Efua", offer, revision: 2 })],
  ["insight/goods/here", ({ seller: place }) => ({ at: { place }, from: "2026-12-01", before: "2026-12-27" })],
  ["ledger/balances", ({ seller: place }) => ({ at: { place } })], ["ledger/statement", ({ seller: place }) => ({ at: { ...mine(), place } })], ["ledger/statement", ({ store, seller: place }) => ({ at: { store, place } })], ["ledger/payouts", ({ store }) => ({ at: { store } })], ["ledger/payouts/approve", ({ store, payout }) => ({ store, id: payout })], ["ledger/payouts/propose", ({ store, seller: place }) => ({ store, id: number, place, currency: GHS })],
  ...["close", "answer", "note", "urgent"].map((what): [string, (x: Theirs) => object] => ["service/requests/act", ({ ref }) => ({ shop, ref, person, body: { do: what, words: "Hello", on: true } })]),
]

/** Everything that south has, in every table with a wall, and its people. */
async function south() {
  const { rows } = await two.db.pool.query<{ name: string }>("select c.oid::regclass::text name from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relkind = 'r' and c.relrowsecurity and n.nspname = any($1) and n.nspname <> 'registry' and (n.nspname = 'receiving' or exists (select from pg_attribute where attrelid = c.oid and attname = 'store')) order by 1", [AREAS])
  const people = (await two.db.pool.query("select t::text as row from registry.people t where business = $1 order by 1", [two.whom.south.business])).rows; expect(people).toHaveLength(2)
  const links = (await two.db.pool.query("select t::text as row from registry.invitations t where business = $1", [two.whom.south.business])).rows; expect(links).toHaveLength(1)
  return [["registry.people", people], ["registry.invitations", links], ...await Promise.all(rows.map(async ({ name }) => { const by = BY_SELLER.has(name.split(".")[0]!) ? "business" : "store"; return [name, (await two.db.pool.query(`select t::text as row from ${name} t where ${by} = $1 order by 1`, [two.whom.south[by]])).rows] }))]
}
const secrets = () => [SECRET, SECRET.toLowerCase(), "southern-secret", "southern_secret", "south_product", ...Object.values(two.made.south).filter((x) => typeof x === "string"), two.whom.south.business, two.whom.south.store, two.owners.south, two.helpers.south]

it("has a line for every address, and none for one that is gone", () => {
  const found: string[] = []
  for (const module of two.on.app.get(ModulesContainer).values()) for (const { metatype } of module.controllers.values()) {
    const at = Reflect.getMetadata(PATH_METADATA, metatype!) as string
    for (const name of Object.getOwnPropertyNames(metatype!.prototype).filter((n) => n !== "constructor")) {
      const method = (metatype!.prototype as Record<string, unknown>)[name], path = typeof method === "function" ? (Reflect.getMetadata(PATH_METADATA, method) as string | undefined) : undefined
      if (path !== undefined) found.push(`${RequestMethod[Reflect.getMetadata(METHOD_METADATA, method as object) as number]} ${[at, path].join("/").replace(/\/+$/, "")}`)
    }
  }
  expect(found.sort()).toEqual(Object.keys(LINES).sort())
})

it("lets nobody in without the key", async () => {
  for (const line of Object.keys(LINES).filter((l) => !["GET healthz", "POST medusa/notices", "POST medusa/quotes"].includes(l))) expect((await two.post(line.slice(5), {}, "wrong")).status, line).toBe(401)
})

it("answers nothing about rights to a request that names nobody", async () => {
  for (const what of ["mine", "here", "businesses", "people", "people/give", "people/take", "people/invite", "people/withdraw", "invitation/accept", "ours", "staff"]) expect((await two.post(`registry/${what}`, {})).status, what).toBe(401)
})

it("answers for one shop with nothing of the other, and to the other's ids as to ids that nobody has", async () => {
  const before = await south(), { business, store } = two.whom.south, theirs: Theirs = { ...two.made.south, order: "south", channel: "sc_south", business, store, place: (await two.on.app.get(Registry).store(store))!.own, helper: two.helpers.south, link: two.invitation, bought: "order-south" }
  // As the owner of north, wherever an address goes by the person.
  const post = (what: string, body: object) => two.post(what, body, undefined, two.owners.north)
  const quiet = (text: string, what: string) => { for (const s of secrets()) expect(text, what).not.toContain(s) }
  for (const [line, x] of Object.entries(LINES)) {
    if ("taken" in x) { const { status, text } = await post(line.slice(5), x.taken(theirs)); expect(status, line).toBe(409); quiet(text, line) }
    if (!("plain" in x)) continue
    const { status, text } = await post(line.slice(5), x.plain); expect(status, `${line} ${text}`).toBeLessThan(300); quiet(text, line)
  }
  for (const [what, body] of [...Object.entries(LINES).flatMap(([line, x]): [string, (x: Theirs) => object][] => ("with" in x ? [[line.slice(5), x.with]] : [])), ...MORE]) {
    const [a, b] = [await post(what, body(theirs)), await post(what, body(NOBODY))], name = `${what} ${JSON.stringify(body(theirs))}`
    expect(a, name).toEqual(b); expect(a.text, name).not.toMatch(/Not what belongs here/); quiet(a.text, name)
  }
  await two.work(); expect(await south()).toEqual(before)
})
