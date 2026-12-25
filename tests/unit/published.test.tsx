import { readFileSync } from "node:fs"
import { NextRequest } from "next/server"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { Blocks, FooterLinks, pageOf, ShopNotice } from "@/components/content"
import { ContactList, PageLinks } from "@/components/page-links"
import { partsOf } from "@/components/designs"
import { live, parseStorefronts } from "@/lib/config"
import { place } from "@/lib/page"
import { passHolds, previewGate, previewPass } from "@/lib/preview"
import { follow, merge } from "@/lib/published"
import { outside } from "@/media/address"
import { pictureFor, showOwn } from "@/media/pictures"
import { pictureSource } from "@/settings/picture"
import { articlesOf, changedOn } from "@/lib/articles"
import { designNames } from "@/settings/brand"
import { contentSettings } from "@/settings/content"

// Only a build can fetch fonts.
vi.mock("@/components/fonts", () => ({ fontClass: () => undefined }))

const raw = JSON.parse(readFileSync("config/test.json", "utf8"))
const file = parseStorefronts(raw)
const [north, south] = raw
const west = { ...south, id: "west", hosts: ["west.test"], publicOrigin: "https://west.test", medusa: { ...south.medusa, publishableKeyEnv: "WEST_MEDUSA_KEY" } }
const published = (...storefronts: unknown[]) => ({ storefronts, drafts: [] })
const names = (list: { id: string; name: string }[]) => Object.fromEntries(list.map((s) => [s.id, s.name]))

Object.assign(process.env, { MEDUSA_URL: "http://m", NORTH_KEY: "a", SOUTH_KEY: "b", NORTH_EDGE_KEY: "c", SETTINGS_KEY: "test-only", WEST_MEDUSA_KEY: "w", NORTH_CUSTOMER_KEY: "n", SESSION_SECRET: "s" })

describe("records from the dashboard", () => {
  it("take the place of the file's record, and leave other shops alone", () =>
    expect(names(merge(file, file, published({ ...north, name: "New North" })).list)).toEqual({ south: "South Garden", north: "New North" }))
  it("can add a shop that no file knows", () =>
    expect(merge(file, file, published(west)).list).toHaveLength(3))
  it("go back to the file's record when they are taken away", () => expect(merge(file, merge(file, file, published({ ...north, name: "New" })).list, published()).list).toEqual(file))
  it("never replace a working shop with a broken one", () => {
    const now = merge(file, file, published({ ...north, name: "Good" })).list
    const { list, refused } = merge(file, now, published({ ...north, publicPath: "no slash" }, { ...south, name: "New South" }))
    expect(names(list)).toEqual({ north: "Good", south: "New South" })
    expect(refused.north).toContain("publicPath")
  })
  it("never take another shop's address", () => {
    const { list, refused } = merge(file, file, published({ ...south, id: "thief", hosts: north.hosts, publicPath: north.publicPath, medusa: west.medusa }))
    expect(list.map((s) => s.id)).toEqual(["north", "south"]); expect(refused.thief).toContain("share the same address")
  })
  it("are refused when this server lacks their keys", () => {
    const { list, refused } = merge(file, file, published({ ...west, medusa: { ...west.medusa, publishableKeyEnv: "NOT_HERE_MEDUSA_KEY" } }))
    expect(list).toHaveLength(2); expect(refused.west).toContain("NOT_HERE_MEDUSA_KEY")
  })
  it("can't open payment, sign-in or another Medusa unless this server allows that shop", () => {
    const signIn = { issuer: "https://evil.test/realms/x", api: "https://evil.test", website: "https://evil.test", clientId: "x" }
    const more = { name: "New", checkoutCountries: ["gh", "us", "ng"], signIn, medusa: { ...north.medusa, customerKeyEnv: "NORTH_CUSTOMER_KEY" } }
    const { list, refused } = merge(file, file, published({ ...north, ...more }, { ...west, checkoutCountries: ["gh"], payments: north.payments, signIn }))
    expect(list.find((s) => s.id === "north")).toEqual({ ...file[0], name: "New" })
    expect(list.find((s) => s.id === "west")).toMatchObject({ checkoutCountries: [], payments: [], signIn: undefined })
    expect(refused.north).toContain("checkoutCountries, signIn, medusa"); expect(refused.west).toContain("SETTINGS_MAY_SELL")
    process.env.SETTINGS_MAY_SELL = "north, other"
    const open = merge(file, file, published({ ...north, ...more })); delete process.env.SETTINGS_MAY_SELL
    expect(open.refused).toEqual({}); expect(open.list.find((s) => s.id === "north")).toMatchObject(more)
  })
  it.each(["SESSION_SECRET", "SETTINGS_KEY", "NORTH_EDGE_KEY", "NORTH_KEY"])("can't send %s to Medusa as a shop's key", (name) => {
    const bad = { ...west, medusa: { ...west.medusa, publishableKeyEnv: name } }
    const { list, refused } = merge(file, file, { storefronts: [bad], drafts: [bad] }, "https://preview.test")
    expect(list).toEqual(file); expect(refused.west).toContain(name); expect(refused["west--draft"]).toContain(name)
  })
  it("can't change where a business's request goes", () => {
    const ours = parseStorefronts([{ ...north, tradeRequests: { urlEnv: "ERP_URL", keyEnv: "TRADE_KEY" } }])
    const list = (tradeRequests: unknown) => merge(ours, ours, published({ ...north, name: "New", tradeRequests })).list[0]
    for (const given of [undefined, { urlEnv: "EVIL_URL", keyEnv: "SESSION_SECRET" }]) expect(list(given)).toMatchObject({ name: "New", tradeRequests: { urlEnv: "ERP_URL", keyEnv: "TRADE_KEY" } })
  })
  it("can't start, stop or redirect the visitor statistics", () => {
    const visitors = { urlEnv: "VISITS_URL", websiteId: "0b0e3c1e-6a53-4c0a-9d1d-2f3a4b5c6d7e" }, ours = parseStorefronts([{ ...north, visitors }])
    for (const given of [undefined, { ...visitors, urlEnv: "EVIL_URL" }]) expect(merge(ours, ours, published({ ...north, name: "New", visitors: given })).list[0]).toMatchObject({ name: "New", visitors })
    expect(merge(file, file, published({ ...north, visitors })).list.find((s) => s.id === "north")?.visitors).toBeUndefined()
  })
  it("can't change or remove where customers type the password of an earlier shop", () => {
    const ours = parseStorefronts([{ ...north, earlierShop: { account: "https://old.test/account" } }])
    for (const earlierShop of [undefined, { account: "https://evil.test/account" }])
      expect(merge(ours, ours, published({ ...north, name: "New", earlierShop })).list[0]).toMatchObject({ name: "New", earlierShop: { account: "https://old.test/account" } })
  })
  it("sets how delivery is paid only where the server agrees, and never who brings a mixed basket", () => {
    const ours = parseStorefronts([{ ...north, delivery: { mixedBy: "one" } }]), rider = published({ ...north, delivery: { ways: ["rider"], mixedBy: "two" } })
    const kept = merge(ours, ours, rider); expect(kept.list[0]!.delivery).toEqual({ ways: ["order", "rider"], mixedBy: "one" }); expect(kept.refused.north).toContain("delivery")
    process.env.SETTINGS_MAY_SELL = "north"
    const open = merge(ours, ours, rider), none = merge(ours, ours, published({ ...north, delivery: { ways: [] } })); delete process.env.SETTINGS_MAY_SELL
    expect(open.list[0]!.delivery).toEqual({ ways: ["rider"], mixedBy: "one" }); expect(open.refused).toEqual({})
    expect(none.refused.north).toContain("at least one way")
    // A shop nobody changed gets no warning.
    const plain = parseStorefronts([north]); expect(merge(plain, plain, published(north)).refused).toEqual({})
  })
  it("can't open a checkout without a way to pay", () => {
    const ours = parseStorefronts([{ ...north, payments: [], tryCheckout: true }]), more = published({ ...north, tryCheckout: true })
    process.env.SETTINGS_MAY_SELL = "north"
    const closed = merge(file, file, more), kept = merge(ours, ours, published(north)); delete process.env.SETTINGS_MAY_SELL
    expect(closed.list[0]!.tryCheckout).toBe(false); expect(kept.list[0]!.tryCheckout).toBe(true)
  })
  it("can't pass for a preview", () => expect(merge(file, file, published({ ...north, preview: true })).list.some((s) => s.preview)).toBe(false))
})

it("without the dashboard's two settings, asks nobody and changes nothing", async () => {
  const before = { ...live }
  await follow()
  expect(live).toEqual(before); expect(live.from).toBe("file")
})

describe("drafts", () => {
  const { list } = merge(file, file, { storefronts: [], drafts: [{ ...north, name: "Draft" }] }, "https://preview.test")
  const draft = list.find((s) => s.preview)!
  it("stand beside the real shop, and sell nothing", () => {
    expect(list.map((s) => s.id)).toEqual(["north", "south", "north--draft"])
    expect(draft).toMatchObject({ name: "Draft", publicOrigin: "https://preview.test", publicPath: "/north", hosts: ["preview.test"], checkoutCountries: [], payments: [], seo: { indexedCountries: [] } })
    expect(draft.edgeKeyEnv).toBeUndefined(); expect(draft.signIn).toBeUndefined()
  })
  it("don't exist without a preview address", () => expect(merge(file, file, { storefronts: [], drafts: [north] }).list).toEqual(file))
  const open = (query: string, cookie?: string) => previewGate(draft, new NextRequest(`https://preview.test/north/gh/en${query}`).nextUrl, () => cookie)
  it("open only with a signed link that hasn't ended", () => {
    const pass = previewPass(draft.id, Date.now() + 60_000)
    expect(open("")?.status).toBe(403); expect(open("?preview=9999999999999.x")?.status).toBe(403)
    expect(open(`?preview=${previewPass("south--draft", Date.now() + 60_000)}`)?.status).toBe(403)
    expect(passHolds(draft.id, previewPass(draft.id, Date.now() - 1))).toBe(false)
    const first = open(`?page=2&preview=${pass}`)!
    expect(first.status).toBe(303); expect(first.headers.get("location")).toBe("https://preview.test/north/gh/en?page=2")
    expect(first.headers.get("set-cookie")).toMatch(/Path=\/north; HttpOnly; SameSite=Lax; Max-Age=\d+; Secure$/)
    expect(open("", pass)).toBeNull()
  })
})

describe("a shop's own words", () => {
  const body = [{ kind: "heading", level: 2, text: [{ text: "How long" }] }, { kind: "paragraph", text: [{ text: "Ask " }, { text: "us", bold: true, to: "/categories/paint" }, { text: " <script>" }] }, { kind: "list", numbered: true, items: [[{ text: "One" }]] }]
  const content = { notice: { text: { en: "Closed on Friday" }, to: "/pages/returns" }, footer: [{ label: { en: "Returns", fr: "Retours" }, to: "/pages/returns" }, { label: { en: "Elsewhere" }, to: "https://a.test/x" }],
    pages: [{ name: "returns", title: { en: "Returns", fr: "Retours" }, body: { en: body } }] }
  const shop = parseStorefronts([{ ...north, content }])[0]!
  const en = place(shop, "gh", "en"), fr = place(shop, "tg", "fr")
  it("link inside the shop and elsewhere", () => {
    expect(renderToStaticMarkup(<FooterLinks w={en} />)).toContain('href="/shop/gh/en/pages/returns"')
    expect(renderToStaticMarkup(<FooterLinks w={en} />)).toContain('href="https://a.test/x" rel="noopener"')
    expect(renderToStaticMarkup(<ShopNotice w={fr} />)).toContain('<aside class="shopnotice" lang="en">')
  })
  it("show a page in one language, and say which", () => {
    expect(pageOf(fr, "returns")).toMatchObject({ title: "Returns", foreign: "en", languages: ["en"] })
    expect(pageOf(en, "nothing")).toBeNull()
    expect(renderToStaticMarkup(<Blocks w={en} blocks={pageOf(en, "returns")!.body} />)).toBe('<h2><span>How long</span></h2><p><span>Ask </span><a href="/shop/gh/en/categories/paint"><strong>us</strong></a><span> &lt;script&gt;</span></p><ol><li><span>One</span></li></ol>')
  })
  it.each(["javascript:alert(1)", "//evil.test", "/\\evil.test", "http://a.test", "https:evil", "pages/x", "/../x", "/a/..", "/pages/%2e%2e/x"])("can't link to %s", (to) => expect(contentSettings.safeParse({ menu: [{ label: { en: "x" }, to }] }).success).toBe(false))
  it("can't link to a page that isn't there", () => expect(contentSettings.safeParse({ ...content, pages: [] }).error?.message).toContain("the page returns"))
  it("can't link to a missing page from inside a text", () => expect(contentSettings.safeParse({ pages: [{ name: "a", title: { en: "A" }, body: { en: [{ kind: "paragraph", text: [{ text: "x", to: "/pages/gone" }] }] } }] }).error?.message).toContain("the page gone"))
  it("can only show pictures the dashboard gave", () => {
    const own = `own:///${"a".repeat(64)}/3000x1000/pump.webp`, banner = (src: string, to = "/products") => ({ home: [{ kind: "banner", title: { en: "x" }, picture: { src }, button: { label: { en: "y" }, to } }] })
    expect(contentSettings.safeParse(banner(own)).success).toBe(true)
    for (const src of ["https://a.test/x.png", "own:///x", own.replace("///", "//evil.test/"), own.replace("pump", "../pump"), `${own}?x`]) expect(contentSettings.safeParse(banner(src)).success, src).toBe(false)
    expect(contentSettings.safeParse(banner(own, "/pages/gone")).error?.message).toContain("the page gone")
    const wide = showOwn(shop, own), tall = showOwn(shop, own.replace("3000x1000", "300x600"))
    expect(wide.srcSet!.match(/ \d+w/g)).toEqual([" 240w", " 400w", " 640w", " 960w", " 1600w"])
    expect(tall.srcSet!.match(/ \d+w/g)).toEqual([" 120w", " 200w", " 300w"]); expect(tall).toMatchObject({ width: 300, height: 600 })
  })
  it("can hold a logo as a small drawing, which gets an address of the shop", () => {
    const drawing = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`, one = drawing("<svg xmlns='http://www.w3.org/2000/svg'/>"), at = /^\/shop\/icons\/logo\.svg\?v=[0-9a-f]{10}$/
    expect(showOwn(shop, one).src).toMatch(at); expect(showOwn(shop, drawing("<svg xmlns='http://www.w3.org/2000/svg' id='b'/>")).src).not.toBe(showOwn(shop, one).src)
    expect(outside(shop, one)).toBe(new URL(shop.publicOrigin).origin + showOwn(shop, one).src)
    expect(pictureSource.safeParse(one).success).toBe(true)
    for (const bad of ["data:text/html;base64,PHNjcmlwdD4=PHNjcmlwdD4=", "data:image/svg+xml,<svg/>", drawing("x".repeat(20000))]) expect(pictureSource.safeParse(bad).success, bad.slice(0, 40)).toBe(false)
  })
  it("are linked where customers need them, by their own titles, and only when they are there", () => {
    const links = (w: typeof en) => renderToStaticMarkup(<PageLinks w={w} of={["delivery", "returns"]} />)
    expect(links(en)).toBe('<ul class="pagelinks"><li><a href="/shop/gh/en/pages/returns">Returns</a></li></ul>')
    expect(links(fr)).toContain('lang="en"')
    expect(links(place(file[0]!, "gh", "en"))).toBe("")
  })
  it("say how to reach the shop from its record, and nothing it doesn't hold", () => {
    const reach = (brand: object) => renderToStaticMarkup(<ContactList w={place({ ...shop, brand: { ...shop.brand, phone: undefined, whatsapp: undefined, email: undefined, ...brand } }, "gh", "en")} />)
    expect(reach({ phone: "+233 20 000 0000", whatsapp: "233200000000" })).toBe('<ul class="reach"><li>Phone: <a href="tel:+233200000000">+233 20 000 0000</a></li><li>WhatsApp: <a href="https://wa.me/233200000000" rel="noopener">+233200000000</a></li></ul>')
    expect(reach({})).toBe("")
  })
  it("give a category staff's own picture, and one of its products without it", () => {
    const own = `own:///${"b".repeat(64)}/1200x800/paint.webp`, [shop] = parseStorefronts([{ ...north, content: { pictures: [{ kind: "category", handle: "paint", picture: { src: own, alt: { en: "Tins of paint" } } }] } }]), tin = { thumbnail: "https://files.test/tin.png" }
    expect(pictureFor(shop!, "fr", "category", "paint", tin)).toMatchObject({ width: 1200, height: 800, alt: "Tins of paint" })
    for (const [kind, handle] of [["brand", "paint"], ["category", "tools"]] as const) { expect(pictureFor(shop!, "en", kind, handle, tin)?.src).toContain("tin.png"); expect(pictureFor(shop!, "en", kind, handle)).toBeUndefined() }
  })
  it("show staff's own picture of a category in every design that draws its categories", () => {
    const own = `own:///${"c".repeat(64)}/1200x800/paint.webp`, paint = { id: "pcat_1", handle: "paint", name: "Paint", children: [] } as never
    const drawn = designNames.flatMap((design) => {
      const [shop] = parseStorefronts([{ ...north, brand: { ...north.brand, design }, content: { pictures: [{ kind: "category", handle: "paint", picture: { src: own } }] } }]), { Categories } = partsOf(shop!)
      return Categories ? [renderToStaticMarkup(<Categories w={place(shop!, "gh", "en")} top={[paint]} examples={new Map()} counts={new Map()} />)] : []
    })
    expect(drawn.length).toBeGreaterThan(3); for (const html of drawn) expect(html).toContain("/paint.webp")
  })
  it("add nothing to a shop without them", () => { const w = place(file[0]!, "gh", "en"); expect(renderToStaticMarkup(<><ShopNotice w={w} /><FooterLinks w={w} /></>)).toBe("") })
})

describe("articles", () => {
  const body = { en: [{ kind: "paragraph" as const, text: [{ text: "Paint dries." }] }] }
  const one = (name: string, date: string, more = {}) => ({ name, title: { en: name }, date, body, ...more })
  const shopWith = (articles: object[], more = {}) => parseStorefronts([{ ...north, content: { articles, ...more } }])[0]!
  const old = one("old", "2026-01-01T00:00:00Z"), fresh = one("fresh", "2026-02-01T00:00:00Z"), later = one("later", "2099-01-01T00:00:00Z")
  it("come newest first, and not before their day, except in a preview", () => {
    const shop = shopWith([old, later, fresh])
    expect(articlesOf(shop).map((a) => a.name)).toEqual(["fresh", "old"]); expect(articlesOf(shop, Date.parse("2099-01-02")).map((a) => a.name)).toEqual(["later", "fresh", "old"])
    expect(articlesOf({ ...shop, preview: true })).toHaveLength(3)
  })
  it("get a link of their own once there are any, unless staff gave one", () => {
    const links = (shop: typeof north) => renderToStaticMarkup(<FooterLinks w={place(shop as never, "gh", "en")} />)
    expect(links(shopWith([old]) as never)).toContain("/gh/en/articles"); expect(links(shopWith([later]) as never)).toBe("")
    expect(links(shopWith([old], { footer: [{ label: { en: "Our blog" }, to: "/articles" }] }) as never).match(/articles/g)).toHaveLength(1)
  })
  it("are refused with one name twice, a link to one that isn't there, or too many", () => {
    const why = (c: object) => contentSettings.safeParse(c).error?.message
    expect(why({ articles: [old, old] })).toContain("Two articles are called old")
    expect(why({ articles: [old], menu: [{ label: { en: "x" }, to: "/articles/gone" }] })).toContain("the article gone")
    expect(why({ articles: Array.from({ length: 201 }, (_, i) => one(`a${i}`, old.date)) })).toContain("Unpublish an old one first")
  })
  it("were changed on the day staff say, and never before they came out", () => {
    const [a] = articlesOf(shopWith([{ ...fresh, updated: "2025-01-01T00:00:00Z" }])), [b] = articlesOf(shopWith([{ ...fresh, updated: "2026-03-01T00:00:00Z" }]))
    expect([changedOn(a!), changedOn(b!)]).toEqual([fresh.date, "2026-03-01T00:00:00Z"])
  })
})
