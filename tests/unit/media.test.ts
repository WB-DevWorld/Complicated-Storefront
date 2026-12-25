import { readFileSync } from "node:fs"
import { createServer } from "node:http"
import type { AddressInfo } from "node:net"
import sharp from "sharp"
import { beforeAll, describe, expect, it } from "vitest"
import { parseStorefronts } from "@/lib/config"
import { fileName, readAddress, resizedPath } from "@/media/address"
import { picturesOf } from "@/media/pictures"
import { madeHow } from "@/media/made-how"
import { resized } from "@/media/resize"
import { manifest } from "@/pwa/manifest"
import { workerSource } from "@/pwa/worker"
import { place } from "@/lib/page"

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
  it("always has a file name", () => { expect(fileName("https://a.test/%E0%A4%A")).toBe("e0-a4-a.webp"); expect(fileName("https://a.test/")).toBe("picture.webp") })
})

describe("what a smaller copy keeps of a photo's hidden data", () => {
  const ai = "http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia"
  const xmp = (inside: string) => `<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/"><dc:creator>Private Name</dc:creator>${inside}</rdf:Description></rdf:RDF></x:xmpmeta>`
  it.each([`<Iptc4xmpExt:DigitalSourceType>${ai}</Iptc4xmpExt:DigitalSourceType>`, `<Iptc4xmpExt:DigitalSourceType rdf:resource="${ai}"/>`])("keeps that it was made with AI, and no name", async (mark) => {
    const photo = await sharp({ create: { width: 60, height: 40, channels: 3, background: "#c33" } }).withXmp(xmp(mark)).jpeg().toBuffer()
    const server = createServer((_, r) => r.end(photo)).listen(0, "127.0.0.1")
    await new Promise((go) => server.once("listening", go))
    try {
      const copy = await sharp(await resized(`http://127.0.0.1:${(server.address() as AddressInfo).port}/a.jpg`, 30)).metadata()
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
