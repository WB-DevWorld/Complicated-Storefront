import { readFileSync } from "node:fs"
import { NextRequest } from "next/server"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { Blocks, FooterLinks, pageOf, ShopNotice } from "@/components/content"
import { live, parseStorefronts } from "@/lib/config"
import { place } from "@/lib/page"
import { passHolds, previewGate, previewPass } from "@/lib/preview"
import { follow, merge } from "@/lib/published"
import { pictureFor, showOwn } from "@/media/pictures"
import { contentSettings } from "@/settings/content"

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
  it("can't change or remove where customers type the password of an earlier shop", () => {
    const ours = parseStorefronts([{ ...north, earlierShop: { account: "https://old.test/account" } }])
    for (const earlierShop of [undefined, { account: "https://evil.test/account" }])
      expect(merge(ours, ours, published({ ...north, name: "New", earlierShop })).list[0]).toMatchObject({ name: "New", earlierShop: { account: "https://old.test/account" } })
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
  it("give a category staff's own picture, and one of its products without it", () => {
    const own = `own:///${"b".repeat(64)}/1200x800/paint.webp`, [shop] = parseStorefronts([{ ...north, content: { pictures: [{ kind: "category", handle: "paint", picture: { src: own, alt: { en: "Tins of paint" } } }] } }]), tin = { thumbnail: "https://files.test/tin.png" }
    expect(pictureFor(shop!, "fr", "category", "paint", tin)).toMatchObject({ width: 1200, height: 800, alt: "Tins of paint" })
    for (const [kind, handle] of [["brand", "paint"], ["category", "tools"]] as const) { expect(pictureFor(shop!, "en", kind, handle, tin)?.src).toContain("tin.png"); expect(pictureFor(shop!, "en", kind, handle)).toBeUndefined() }
  })
  it("add nothing to a shop without them", () => { const w = place(file[0]!, "gh", "en"); expect(renderToStaticMarkup(<><ShopNotice w={w} /><FooterLinks w={w} /></>)).toBe("") })
})
