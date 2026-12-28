/**
 * A shop's settings are written twice: as the shop's rules (storefrontSchema) and as the dashboard's form. This reads
 * both and fails when they differ, so that nobody has to remember the second place.
 *
 * It keeps no list of which field becomes which setting. It fills in the whole form, changes one field at a time, and
 * looks at what changes in the record that the dashboard really makes (src/record.ts).
 */
import type { CollectionConfig, Field } from "payload"
import { describe, expect, it } from "vitest"
import { z } from "zod"
import { storefrontSchema } from "@/lib/config"
import { Articles } from "../src/articles"
import { Pages } from "../src/pages"
import { Pictures } from "../src/pictures"
import { complete, pictureBook, toRecord } from "../src/record"
import { Shops } from "../src/shops"
import { Topics } from "../src/topics"

// ---- The differences we want, each with its reason. A line that is no longer needed fails too. ----
/** The shop knows it, and the form doesn't. A name stands for everything under it. */
const ONLY_IN_THE_SHOP: Record<string, string> = {
  keepOrders: "Needs the shop's own channels in Medusa's settings. Only the server's file may",
  findOrders: "Needs the shop's key in Medusa's settings. Only the server's file may",
  "campaigns.days": "An order then says which campaign brought it, so the privacy page must say so first. Only the server's file may",
  tryCheckout: "Opens the checkout of a test shop. Only the server's file may",
  marketplace: "Several businesses sell there. Only the server's file may, until a payment can be divided",
  "delivery.mixedBy": "A word agreed with Medusa's team. Only the server's file may",
  "delivery.days": "Staff can't promise other days than Medusa and the drivers keep. Only the server's file may",
  "delivery.fromMedusa": "A release switch: on once Medusa sends the words and somebody has read them. Only the server's file may",
  "delivery.closed": "Medusa will hold the holidays. Until then only the server's file may",
  earlierShop: "Written once, when a brand moves from another shop. No field was made for it",
  tradeRequests: "Where a server sends requests, and with which key. Only the server's file may",
  abroad: "Opens payment in a country abroad, once the owner has decided about import duty. Only the server's file may",
  "payments[].currencies": "What a payment company takes was agreed with it. Only the server's file may",
  "payments[].chargedIn": "Goes with an amount that Medusa has to send first. Only the server's file may",
  closed: "The shop follows it. A switch of its own (src/brands.ts), so that it takes effect without a publish",
  access: "A list of its own, under Customers of other shops, that counts without a publish (src/visiting.ts)",
  "content.menus": "Documents of their own, under Menus (src/menus.ts), tried in menus.test.ts",
  keys: "Documents of their own, under Keys, which never show in a form (src/keys.ts)",
  preview: "Not a setting: the app marks a draft with it",
}
/** The form asks for it, and nothing in the shop changes. */
const ONLY_IN_THE_FORM: Record<string, string> = {
  "address.ours": "The platform owner's word for one publish, that the address is ours (src/publish.ts)",
  called: "The name staff see in lists (src/called.ts), so it must never reach the shop",
  "page: ready": "Between those who write and those who publish (src/components/checks.tsx)",
  "page: remark": "For staff only, so it must never reach the shop",
  "article: ready": "The same for articles",
  "article: remark": "The same for articles",
}
/** Both have it, with another limit. */
const OTHER_LIMITS: Record<string, string> = {
  "content.pages": "Pages are documents of their own, so no field can count them. Publishing refuses one too many",
  "content.articles": "The same for articles",
  "content.topics": "The same for topics",
  "content.menus": "The same for menus. How many links fit is counted by src/menu-items.ts, with the shop's own numbers",
  "search.synonyms": "One line of the form is a whole group. It asks the shop's own rule (searchSettings)",
}

type Any = Record<string, any>
type Path = (string | number)[]

// ---- The form ----
type Entry = { path: string; field: Any; put: (value: unknown) => void; values: [unknown, unknown] }
const text = (words: string) => ({ root: { children: [{ type: "paragraph", children: [{ type: "text", text: words }] }] } })
/** What people may type. The two answers to a question are the first two that its field takes. */
const TYPED = ["00000000-0000-4000-8000-000000000001", "00000000-0000-4000-8000-000000000002", "a", "b", "A_B", "1A", "a b", "a, b", "a, c", "é", "123", "12345678", "123456789", "https://example.com", "https://example.org", "https://example.com/a", "https://example.com/a?b=c#d", "http://example.com", "/a", "/b", "/a/", "/A?b", "a@example.com", "07:30", "08:30", "#aabbcc", "#AABBCC", "a.example", "a.example:3000", "+233 20 000 0000", "a".repeat(100), "a".repeat(300), `/${"a".repeat(600)}`]
/** As Payload does: a field's own rule stands in place of Payload's, which only looks at the length. */
const takes = (f: Any, v: string) => (f.validate ? f.validate(f.hasMany ? [v] : v, { ...f, siblingData: {} }) === true : !(f.maxLength && v.length > f.maxLength))
/** Two different answers to one question of the form. */
function answers(f: Any): [unknown, unknown] {
  const one = (letter: "a" | "b") => {
    const second = letter === "b", offered = (i: number) => f.options[i]?.value ?? f.options[i]
    if (f.type === "checkbox") return !second
    if (f.type === "select") { const v = offered(Number(second)); return f.hasMany ? [v] : v }
    if (f.type === "number") return (f.min ?? 1) + Number(second)
    if (f.type === "date") return `2026-01-0${second ? 2 : 1}T00:00:00.000Z`
    if (f.type === "upload") return second ? 2 : 1
    if (f.type === "relationship") return [second ? 2 : 1]
    if (f.type === "json") return { market: { setting: letter } }
    if (f.type === "richText") return text(letter)
    if (["text", "textarea", "email"].includes(f.type)) { const v = TYPED.filter((v) => takes(f, v))[Number(second)]; return f.hasMany ? [v] : v }
    throw new Error(`This test doesn't know a field of the type ${f.type} yet`)
  }
  const said = [one("a"), one("b")] as const
  return f.localized ? [{ en: said[0], fr: said[0] }, { en: said[1], fr: said[1] }] : [...said]
}
/** Fills in every field, and gives a way to change each. */
function fill(fields: Field[], doc: Any, at: string, out: Entry[]) {
  for (const f of fields as Any[]) {
    // A person or a shop's number is no setting by itself. Nor is what only shows something. Two texts of the shop are.
    if (f.type === "ui" || (f.type === "relationship" && !["topics", "articles"].includes(f.relationTo))) continue
    if (f.type === "tabs") { for (const tab of f.tabs) fill(tab.fields, tab.name ? (doc[tab.name] = {}) : doc, tab.name ? `${at}${tab.name}.` : at, out); continue }
    if (f.type === "row" || f.type === "collapsible") { fill(f.fields, doc, at, out); continue }
    const path = at + f.name
    if (f.type === "group") { fill(f.fields, (doc[f.name] = {}), `${path}.`, out); continue }
    if (f.type === "array" || f.type === "blocks") {
      const rows: Any[] = f.type === "array" ? [{}] : f.blocks.map((b: Any) => ({ blockType: b.slug }))
      doc[f.name] = rows
      out.push({ path, field: f, put: (v) => { doc[f.name] = v }, values: [rows, []] })
      if (f.type === "array") fill(f.fields, rows[0]!, `${path}[].`, out)
      else f.blocks.forEach((b: Any, i: number) => fill(b.fields, rows[i]!, `${path}[${b.slug}].`, out))
      continue
    }
    const values = answers(f)
    doc[f.name] = values[0]
    out.push({ path, field: f, put: (v) => { doc[f.name] = v }, values })
  }
}
const form = { shop: {} as Any, page: {} as Any, article: { id: 1 } as Any, topic: { id: 1 } as Any }, entries: Entry[] = []
for (const [part, collection] of [["shop", Shops], ["page", Pages], ["article", Articles], ["topic", Topics]] as [keyof typeof form, CollectionConfig][]) fill(collection.fields, form[part], part === "shop" ? "" : `${part}: `, entries)
const pictures = [1, 2].map((id) => ({ id, hash: String(id).repeat(64), width: id, height: id, slug: `p${id}`, title: { en: `picture ${id}`, fr: `picture ${id}` } }))
{
  // Of a picture itself, only its words reach a shop.
  const words = (Pictures.fields as Any[]).find((f) => f.name === "title")!
  entries.push({ path: "picture: title", field: words, put: (v) => { pictures[0]!.title = v as { en: string; fr: string } }, values: [pictures[0]!.title, { en: "other", fr: "other" }] })
}
/** What an article can point to besides the first. */
const second = { id: 2, name: "second", title: { en: "second", fr: "second" }, date: "2026-01-01T00:00:00.000Z", body: { en: text("second"), fr: text("second") } }
const made = () => JSON.parse(JSON.stringify(complete(toRecord(form.shop, [form.page], [form.article, second], pictureBook(pictures), {}, [form.topic, second])))) as Any
/** With the platform's door, a shop needs no sign-in of its own, and what stands in those fields doesn't count. */
const DOOR = "connection.signIn.door"
/** The form has a second place for a few settings, which counts only while the first is empty. */
const uploads = entries.filter((e) => e.field.type === "upload" || e.path === DOOR)

function changes(a: unknown, b: unknown, at: Path = []): Path[] {
  if (a === b) return []
  if (!a || !b || typeof a !== "object" || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b)) return [at]
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => changes((a as Any)[k], (b as Any)[k], [...at, Array.isArray(a) ? Number(k) : k]))
}

// ---- The shop's rules ----
const rules = z.toJSONSchema(storefrontSchema, { io: "input", unrepresentable: "any" }) as Any
{
  // Two ways to sign in, of which a shop has one. For this comparison they are one list of settings.
  const { anyOf, ...rest } = rules.properties.signIn
  rules.properties.signIn = { ...rest, type: "object", properties: Object.assign({}, ...anyOf.map((way: Any) => way.properties)) }
}
const kindOf = (branch: Any): string | undefined => branch.properties?.kind?.const
const choice = (node: Any): Any[] | undefined => { const all = node.oneOf ?? node.anyOf; return all?.every(kindOf) ? all : undefined }
/** What an editor writes is turned into blocks by src/record.ts, not typed in fields. It counts as one setting here. */
const written = (path: string) => path.endsWith("body")

/** A list itself, apart from what is in it. */
const LIST = "[] as a list"
type Setting = { path: string; node: Any }
/** Every setting the shop knows, and every list with its limits. */
function settings(node: Any, path = ""): Setting[] {
  const kinds = choice(node), to = (name: string) => (path ? `${path}.${name}` : name)
  if (written(path)) return [{ path, node }]
  if (kinds) return kinds.flatMap((k) => { const { kind, ...properties } = k.properties; return Object.keys(properties).length ? settings({ ...k, properties }, `${path}[${kind.const}]`) : [{ path: `${path}[${kind.const}]`, node: {} }] })
  if (node.properties) return Object.entries(node.properties as Any).flatMap(([name, x]) => settings(x, to(name)))
  if (node.type === "object" && typeof node.additionalProperties === "object") return settings(node.additionalProperties, to("*"))
  if (node.type === "array") return [{ path: `${path}${LIST}`, node: { maxItems: node.maxItems, minItems: node.minItems } }, ...(choice(node.items) ? settings(node.items, path) : settings(node.items, `${path}[]`))]
  return [{ path, node }]
}
/** The setting that one place in a record belongs to, or nothing when the shop doesn't know it. */
function settingAt(record: Any, place: Path): string | undefined {
  let node = rules, value: any = record, path = ""
  for (const key of place) {
    if (written(path)) return path
    value = value?.[key]
    const next = typeof key === "number" ? node.items : node.properties?.[key] ?? (typeof node.additionalProperties === "object" ? node.additionalProperties : undefined)
    if (!next) return undefined
    const kinds = choice(next)
    if (typeof key === "number") path += kinds ? "" : "[]"
    else path += `${path ? "." : ""}${node.properties?.[key] ? key : "*"}`
    node = next
    if (kinds) { const mine = kinds.find((k) => kindOf(k) === value?.kind); if (!mine) return undefined; node = mine; path += `[${value.kind}]` }
  }
  return path
}

// ---- One beside the other ----
const known = settings(rules), nodes = new Map(known.map((s) => [s.path, s.node]))
/** The fields that change each setting, with the values it took. */
const reached = new Map<string, { fields: Set<Entry>; values: Set<string> }>(), unknown = new Set<string>(), unused: string[] = []
const at = (record: Any, place: Path) => place.reduce<any>((v, k) => v?.[k], record)
function note(e: Entry): Path[] {
  const a = made(); e.put(e.values[1]); const b = made(); e.put(e.values[0])
  const places = changes(a, b)
  for (const record of [a, b]) for (const p of places) {
    const value = at(record, p)
    if (value === undefined || (e.path === DOOR && p.at(-1) !== "door")) continue
    const path = settingAt(record, p)
    if (path === undefined) { unknown.add(`${e.path}, written as ${p.join(".")}`); continue }
    const name = e.field.type === "array" || e.field.type === "blocks" ? path.replace(/\[[^\]]*\]$/, "") + LIST : path
    const so = reached.get(name) ?? { fields: new Set(), values: new Set() }
    reached.set(name, so); so.fields.add(e)
    if (typeof value !== "object") so.values.add(String(value))
  }
  return places
}
for (const e of entries) {
  if (note(e).length) continue
  // The address of a logo counts only while no picture is chosen, and a sign-in of the shop's own only without the door.
  for (const u of uploads) u.put(null)
  if (!note(e).length) unused.push(e.path)
  for (const u of uploads) u.put(u.values[0])
}
// A part of the home page, or of a landing page, that fills itself has no field. It is there when its kind is.
const whole = made()
for (const place of [["content", "home"], ["content", "pages", 0, "parts"]] as Path[]) at(whole, place).forEach((_: unknown, i: number) => { const path = settingAt(whole, [...place, i]); if (!path) unknown.add(`${place.join(".")}, part ${i + 1}`); else if (!reached.has(path)) reached.set(path, { fields: new Set(), values: new Set() }) })

/** Zod writes the largest whole number a computer counts exactly. That is no limit of ours. */
const real = (n: unknown) => (typeof n === "number" && Math.abs(n) < Number.MAX_SAFE_INTEGER ? n : undefined)
const valuesOf = (n: Any): string[] | undefined => (n.enum ?? (n.const !== undefined ? [n.const] : n.anyOf?.every((x: Any) => x.const !== undefined) ? n.anyOf.map((x: Any) => x.const) : undefined))?.map(String).sort()

function differences({ path, node: n }: Setting): string[] {
  const say: string[] = [], fields = [...(reached.get(path)?.fields ?? [])].map((e) => e.field)
  const compare = (what: string, mine: unknown, theirs: unknown) => { if (mine !== theirs) say.push(`${path}: ${what} ${mine ?? "none"} in the form, ${theirs ?? "none"} in the shop`) }
  if (path.endsWith(LIST)) {
    if (!fields.length && n.maxItems) {
      const choices = [...(reached.get(path.replace(LIST, "[]"))?.fields ?? [])].find((e) => e.field.hasMany)?.field
      const most = choices?.options?.length ?? choices?.maxRows
      if (!most || most > n.maxItems) compare("at most", most, n.maxItems)
    }
    for (const f of fields) { compare("at most", f.maxRows, n.maxItems); compare("at least", f.minRows, n.minItems) }
    return say
  }
  const theirs = valuesOf(n)
  // Two boxes to tick can stand for one choice.
  if (theirs && !fields.some((f) => f.type === "select")) compare("choices", [...(reached.get(path)?.values ?? [])].sort().join(" "), theirs.join(" "))
  for (const f of fields) {
    if (f.type === "text" || f.type === "textarea") compare("letters", f.maxLength, n.maxLength)
    if (f.type === "number") { compare("from", f.min, real(n.minimum) ?? (n.exclusiveMinimum === undefined ? undefined : n.exclusiveMinimum + 1)); compare("up to", f.max, real(n.maximum)) }
    if (f.type === "select") {
      const mine = f.options.map((o: Any) => String(o.value ?? o)).sort() as string[]
      if (theirs) compare("choices", mine.join(" "), theirs.join(" "))
      else if (n.pattern) compare("refused", mine.filter((v) => !new RegExp(n.pattern).test(v)).join(" "), "")
    }
  }
  return say
}
/** What is left after the differences we want, and the lines above that nothing needs. */
function beside(found: string[], wanted: Record<string, string>) {
  const under = (name: string, x: string) => x === name || [".", "[", ":"].some((end) => x.startsWith(name + end))
  return { differ: found.filter((x) => !Object.keys(wanted).some((name) => under(name, x))), needless: Object.keys(wanted).filter((name) => !found.some((x) => under(name, x))) }
}
const none = { differ: [], needless: [] }

describe("a shop's settings, in the form and in the shop", () => {
  it("reads both, so that nothing below passes over an empty list", () => { expect(entries.length).toBeGreaterThan(100); expect(known.length).toBeGreaterThan(100) })
  it("has a field for every setting of the shop", () => expect(beside(known.filter((s) => !s.path.endsWith(LIST) && !reached.has(s.path)).map((s) => s.path), ONLY_IN_THE_SHOP)).toEqual(none))
  it("writes nothing that the shop doesn't know", () => expect([...unknown]).toEqual([]))
  it("sends the door alone, without a sign-in of the shop's own", () => expect(made().signIn).toEqual({ door: true }))
  it("asks for nothing that changes nothing", () => expect(beside(unused, ONLY_IN_THE_FORM)).toEqual(none))
  it("has the same choices and the same limits", () => expect(beside(known.filter((s) => s.path.endsWith(LIST) || reached.has(s.path)).flatMap(differences), OTHER_LIMITS)).toEqual(none))
  it("takes nothing in a field that the shop then refuses", () => {
    const refused: string[] = []
    for (const e of entries.filter((e) => e.field.type === "text" || e.field.type === "textarea")) {
      const covered = e.path === "look.logoUrl" || (e.path.startsWith("connection.signIn.") && e.path !== DOOR)
      if (covered) for (const u of uploads) u.put(null)
      for (const v of TYPED.filter((v) => takes(e.field, v))) {
        e.put(null); const without = made(); e.put(e.field.localized ? { en: v, fr: v } : e.field.hasMany ? [v] : v)
        const record = made(), places = changes(without, record).map((p) => p.join("."))
        const said = storefrontSchema.safeParse(record).error?.issues.filter((i) => places.some((p) => `${i.path.join(".")}.`.startsWith(`${p}.`))) ?? []
        if (said.length) refused.push(`${e.path}: ${v.slice(0, 40)}: ${said[0]!.path.join(".")} ${said[0]!.message}`)
      }
      e.put(e.values[0]); if (covered) for (const u of uploads) u.put(u.values[0])
    }
    expect(refused).toEqual([])
  })
})
