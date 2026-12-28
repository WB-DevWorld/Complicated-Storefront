import { createHash } from "node:crypto"
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { createServer } from "node:http"
import type { AddressInfo } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"
import sharp from "sharp"
import { beforeAll, describe, expect, it, vi } from "vitest"
import { parseStorefronts, publicBase } from "@/lib/config"
import { fileName, outside, readAddress, resizedPath } from "@/media/address"
import { picturesOf } from "@/media/pictures"
import { madeHow } from "@/media/made-how"
import { ASK_AGAIN, resized } from "@/media/resize"
import { Gone } from "@/media/gone"
import { manifest } from "@/pwa/manifest"
import { workerSource } from "@/pwa/worker"
import { place } from "@/lib/page"
import { OWN } from "@/settings/picture"

const [north, south] = parseStorefronts(JSON.parse(readFileSync("config/test.json", "utf8"))) as [ReturnType<typeof parseStorefronts>[0], ReturnType<typeof parseStorefronts>[0]]
const site = "http://127.0.0.1:4950"
const parts = (path: string) => { const [, , , width, sig, source, name] = path.split("/"); return { width, sig, source, name } as { width: string; sig: string; source: string; name: string } }
beforeAll(() => { process.env.SESSION_SECRET = "test-only" })

describe("resized pictures", () => {
  const source = `${site}/a/Yellow%20Pump.JPG`
  it("reads back an address we wrote", () => {
    const path = resizedPath(north, 400, source)
    expect(path).toMatch(/^\/shop\/media\/400\/[\w-]{22}\/[\w-]+\/yellow-pump\.webp$/)
    expect(readAddress(north, parts(path))).toEqual({ width: 400, source })
  })
  it("refuses an address that was changed, made up, or written for another shop", () => {
    const good = parts(resizedPath(north, 400, source))
    expect(readAddress(north, { ...good, width: "640" })).toBeNull()
    expect(readAddress(north, { ...good, width: "401" })).toBeNull()
    expect(readAddress(north, { ...good, name: "other.webp" })).toBeNull()
    expect(readAddress(north, { ...good, source: Buffer.from(`${site}/b.jpg`).toString("base64url") })).toBeNull()
    expect(readAddress({ ...south, media: north.media }, good)).toBeNull()
  })
  it("refuses a site the shop's record does not name, even when signed", () =>
    expect(readAddress(north, parts(resizedPath(north, 400, "http://192.0.2.10/x.jpg")))).toBeNull())
  it("shows a seller's picture from the shop's own address, and tells others that address too", () => {
    const own = (x: string) => `own:///${x.repeat(64)}/clay-pot-0123456789.webp`, [a, b] = [own("a"), own("b")] as [string, string], shown = picturesOf({ thumbnail: b, images: [{ url: a }, { url: b }] }, null, north)
    expect(shown).toHaveLength(2); expect(shown[0]!.src).toMatch(/^\/shop\/media\/960\/[\w-]{22}\/[\w-]+\/clay-pot-0123456789\.webp$/); expect(readAddress(north, parts(shown[0]!.src))).toEqual({ width: 960, source: b })
    // A basket and an order keep only the first one.
    expect(picturesOf({ thumbnail: a }, null, south)[0]!.src).toContain("/media/960/")
    expect(outside(north, a)).toBe(publicBase(north) + resizedPath(north, 960, a).slice(north.publicPath.length)); expect(outside(north, "https://a.test/x.jpg")).toBe("https://a.test/x.jpg")
    for (const wrong of ["own:///x", a.replace("///", "//evil.test/"), a.replace("clay", "../clay"), `${a}?x`, a.replace("clay", "0x0/clay")]) expect(picturesOf({ thumbnail: wrong }, null, north), wrong).toEqual([])
    // Staff's own pictures still need their size.
    expect(OWN.test(a)).toBe(false)
  })
  it("fetches a seller's picture from the dashboard once, and only the right one", async () => {
    const bytes = await sharp({ create: { width: 60, height: 40, channels: 3, background: "#c33" } }).webp().toBuffer(), hash = createHash("sha256").update(bytes).digest("hex"), asked: string[] = [], folder = mkdtempSync(join(tmpdir(), "own-"))
    const server = createServer((q, r) => { asked.push(`${q.url} ${q.headers.authorization}`); r.end(bytes) }).listen(0, "127.0.0.1"); await new Promise((go) => server.once("listening", go))
    vi.stubEnv("SETTINGS_URL", `http://127.0.0.1:${(server.address() as AddressInfo).port}`); vi.stubEnv("SETTINGS_KEY", "test-only"); vi.stubEnv("SETTINGS_COPY", join(folder, "copy.json"))
    try {
      expect((await sharp((await resized(`own:///${hash}/clay-pot.webp`, 30)).body).metadata()).width).toBe(30); await resized(`own:///${hash}/clay-pot.webp`, 40); expect(asked).toEqual([`/pictures/${hash} Bearer test-only`])
      await expect(resized(`own:///${"0".repeat(64)}/clay-pot.webp`, 30)).rejects.toThrow("another picture")
    } finally { server.close(); vi.unstubAllEnvs(); rmSync(folder, { recursive: true }) }
  })
  it("always has a file name", () => { expect(fileName("https://a.test/%E0%A4%A")).toBe("e0-a4-a.webp"); expect(fileName("https://a.test/")).toBe("picture.webp") })
})

describe("a picture that is taken down", () => {
  const photo = (colour: string) => sharp({ create: { width: 60, height: 40, channels: 3, background: colour } }).jpeg().toBuffer()
  /** A picture's site that can change its mind, and counts how often it sent the whole file. */
  async function siteWith(tags: boolean) {
    const state = { status: 200, file: await photo("#c33"), tag: '"one"', sent: 0 }
    const server = createServer((_, r) => { if (state.status === 200) state.sent++; r.writeHead(state.status, tags ? { etag: state.tag } : {}); r.end(state.status === 200 ? state.file : "") }).listen(0, "127.0.0.1")
    await new Promise((go) => server.once("listening", go))
    return { state, at: `http://127.0.0.1:${(server.address() as AddressInfo).port}/a.jpg`, close: () => server.close() }
  }
  const days = (n: number) => vi.setSystemTime(Date.now() + n * ASK_AGAIN + 1000)
  it("goes from this server at the next question, in every size", async () => {
    vi.useFakeTimers({ toFake: ["Date"] }); const s = await siteWith(true)
    try {
      const first = await resized(s.at, 30); await resized(s.at, 40)
      s.state.status = 404
      expect(await resized(s.at, 30)).toMatchObject({ tag: first.tag }) // Not asked again within the day.
      days(1)
      await expect(resized(s.at, 30)).rejects.toBeInstanceOf(Gone)
      await expect(resized(s.at, 40)).rejects.toBeInstanceOf(Gone)
    } finally { s.close(); vi.useRealTimers() }
  })
  it("is fetched once however many ask at the same time, whatever tag they bring", async () => {
    const s = await siteWith(true)
    try {
      const all = await Promise.all(Array.from({ length: 40 }, (_, i) => resized(s.at, 30, `"${String(i).padStart(22, "x")}"`)))
      expect(all.every((x) => x.body)).toBe(true); expect(s.state.sent).toBe(1)
    } finally { s.close() }
  })
  it("stays while its site is only away, but not for ever", async () => {
    vi.useFakeTimers({ toFake: ["Date"] }); const s = await siteWith(true)
    try {
      const first = await resized(s.at, 30)
      s.state.status = 503; days(1)
      expect((await resized(s.at, 30)).body).toEqual(first.body)
      days(7)
      await expect(resized(s.at, 30)).rejects.toThrow("503")
    } finally { s.close(); vi.useRealTimers() }
  })
  it.each([true, false])("tells whoever holds a copy that it is still right, or sends the new one (site with tags: %s)", async (tags) => {
    vi.useFakeTimers({ toFake: ["Date"] }); const s = await siteWith(tags)
    try {
      const { tag } = await resized(s.at, 30)
      days(1)
      expect((await resized(s.at, 30, tag)).tag).toBe(tag)
      s.state.file = await photo("#33c"); s.state.tag = '"two"'; days(1)
      const next = await resized(s.at, 30, tag)
      expect(next.tag).not.toBe(tag); expect(next.body?.length).toBeGreaterThan(0)
    } finally { s.close(); vi.useRealTimers() }
  })
  it("makes nothing again for a copy held elsewhere", async () => {
    const s = await siteWith(true)
    try {
      const { tag } = await resized(s.at, 30)
      expect(await resized(`${s.at}?other`, 30, tag)).toEqual({ tag })
    } finally { s.close() }
  })
})

describe("what a smaller copy keeps of a photo's hidden data", () => {
  const ai = "http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia"
  const xmp = (inside: string) => `<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/"><dc:creator>Private Name</dc:creator>${inside}</rdf:Description></rdf:RDF></x:xmpmeta>`
  it.each([`<Iptc4xmpExt:DigitalSourceType>${ai}</Iptc4xmpExt:DigitalSourceType>`, `<Iptc4xmpExt:DigitalSourceType rdf:resource="${ai}"/>`])("keeps that it was made with AI, and no name", async (mark) => {
    const photo = await sharp({ create: { width: 60, height: 40, channels: 3, background: "#c33" } }).withXmp(xmp(mark)).jpeg().toBuffer()
    const server = createServer((_, r) => r.end(photo)).listen(0, "127.0.0.1")
    await new Promise((go) => server.once("listening", go))
    try {
      const copy = await sharp((await resized(`http://127.0.0.1:${(server.address() as AddressInfo).port}/a.jpg`, 30)).body).metadata()
      expect(copy).toMatchObject({ format: "webp", width: 30 })
      expect(copy.xmp?.toString()).toContain(ai)
      expect(copy.xmp?.toString()).not.toContain("Private")
    } finally { server.close() }
  })
  const none = Buffer.alloc(0)
  it("reads the mark in single quotes, too", () =>
    expect(madeHow(Buffer.from(`<rdf:Description Iptc4xmpExt:DigitalSourceType='${ai}'/>`), none)).toContain(`"${ai}"`))
  it("reads the mark from a signed record when the photo has it nowhere else", () => {
    // In such a record the next field follows at once, and its first byte can look like a letter.
    const file = Buffer.concat([Buffer.from([0xff, 0xd8, 0x78, 0x46]), Buffer.from(`${ai}kdescription`), Buffer.from([0, 0xff])])
    expect(madeHow(undefined, file)).toContain(`"${ai}"`)
    expect(madeHow(Buffer.from(xmp("")), file)).toContain(`"${ai}"`)
    expect(madeHow(undefined, Buffer.from(ai.replace("trainedA", "compositeWithTrainedA")))).toContain("compositeWithTrainedAlgorithmicMedia\"")
  })
  it("writes nothing for other pictures, or for a word that isn't one", () => {
    expect(madeHow(undefined, none)).toBeUndefined()
    expect(madeHow(Buffer.from(xmp("")), none)).toBeFalsy()
    expect(madeHow(undefined, Buffer.from(ai.replace("trainedAlgorithmicMedia", "digitalCapture")))).toBeFalsy()
    expect(madeHow(Buffer.from(xmp(`<Iptc4xmpExt:DigitalSourceType>${ai}&quot;/&gt;</Iptc4xmpExt:DigitalSourceType>`)), none)).toBeFalsy()
  })
})

describe("which pictures a product shows", () => {
  const cdn = (n: string) => ({ url: `https://media.test/${n}-1600.webp`, sizes: [400, 1600].map((w) => ({ url: `https://media.test/${n}-${w}.webp`, width: w, height: w })), alt: `Picture ${n}` })
  const product = { thumbnail: cdn("a").url, images: [{ url: cdn("b").url }, { url: cdn("a").url }], metadata: { pim_pictures: [cdn("a"), cdn("b")] } as Record<string, unknown> }
  it("uses the sizes the Bridge made, the thumbnail first", () => {
    const [a, b] = picturesOf(product, null, north)
    expect(a).toEqual({ src: cdn("a").url, srcSet: "https://media.test/a-400.webp 400w, https://media.test/a-1600.webp 1600w", width: 1600, height: 1600, alt: "Picture a" })
    expect(b?.src).toBe(cdn("b").url)
  })
  it("shows the chosen colour's own pictures", () =>
    expect(picturesOf(product, { metadata: { pim_variant_pictures: [cdn("b").url] } }, north).map((p) => p.src)).toEqual([cdn("b").url]))
  it("follows this shop's own choice, where an empty list means none", () => {
    const by = (list: unknown) => ({ ...product, metadata: { ...product.metadata, pim_media_by_channel: { sc_north: { pim_pictures: list } } } })
    expect(picturesOf(by([cdn("c")]), null, north).map((p) => p.src)).toEqual([cdn("c").url])
    expect(picturesOf(by([]), null, north)).toEqual([])
    expect(picturesOf(by(undefined), null, north)).toHaveLength(2)
    expect(picturesOf(by([cdn("c")]), null, south)).toHaveLength(2)
  })
  it("resizes only from named sites, and never links to anything but a web address", () => {
    expect(picturesOf({ thumbnail: `${site}/x.jpg` }, null, north)[0]?.srcSet).toContain("/shop/media/240/")
    expect(picturesOf({ images: [{ url: "https://else.test/x.jpg" }], metadata: { pim_picture_words: { "https://else.test/x.jpg": "The box, front" } } }, null, north)[0]?.alt).toBe("The box, front")
    expect(picturesOf({ thumbnail: "https://else.test/x.jpg" }, null, north)).toEqual([{ src: "https://else.test/x.jpg", alt: undefined }])
    expect(picturesOf({ thumbnail: "javascript:alert(1)" }, null, north)).toEqual([])
    expect(picturesOf({ thumbnail: null, images: null, metadata: null }, null, north)).toEqual([])
  })
})

describe("the installed app", () => {
  it("stays inside the shop's own path, with one identity", () => {
    const at = manifest(north, place(north, "gh", "en")), plain = manifest(north)
    expect(at).toMatchObject({ id: "/shop/", scope: "/shop/", start_url: "/shop/gh/en", short_name: "North" })
    expect(plain.id).toBe(at.id)
    for (const i of at.icons) expect(i.src).toMatch(/^\/shop\/icons\//)
    expect(manifest(south)).toMatchObject({ id: "/", name: "South Garden", theme_color: "#7A1F5C" })
  })
  it("gives each shop its own caches, and a worker that is valid", () => {
    for (const s of [north, south]) { const source = workerSource(s, ""); expect(() => new Function(source)).not.toThrow(); expect(source).toContain(`sf:${s.id}:`) }
    expect(workerSource(north, "")).not.toContain("sf:south:")
  })
  it("keeps pages people read, and none about their order", () => {
    const keptName = new Function("self", `${workerSource(north, "")}\nreturn keptName`)({ addEventListener() {}, location: { origin: "https://x.example" } }) as (url: URL) => string | null
    const kept = (path: string) => keptName(new URL(`/shop${path}`, "https://x.example"))
    for (const path of ["/gh/en", "/gh/en/products/paint", "/gh/en/pages/delivery", "/gh/en/brands/bosmt"]) expect(kept(path)).toBe(`/shop${path}`)
    for (const path of ["/gh/en/pages", "/gh/en/pages/a/b", "/gh/en/products/paint/review", "/gh/en/basket", "/gh/en/checkout", "/gh/en/order/1", "/gh/en/account", "/gh/en/search?q=a", "/gh/en/pages/delivery?x=1", "/pages/delivery"]) expect(kept(path), path).toBeNull()
  })
  it("changes when the offline page does, so phones fetch the new one", () => {
    expect(workerSource({ ...north, name: "Another name" }, "")).not.toBe(workerSource(north, ""))
    expect(workerSource(north, "")).toBe(workerSource(north, ""))
  })
  it("can be taken off every phone by the shop's record", () => {
    const off = workerSource({ ...north, media: { ...north.media, offline: false } }, "")
    expect(() => new Function(off)).not.toThrow(); expect(off).toContain("unregister"); expect(off).not.toContain("respondWith")
  })
})
