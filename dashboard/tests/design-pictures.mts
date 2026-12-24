/**
 * Takes the pictures that staff choose a design from (src/designs), from the built shop with made-up
 * goods. Every product is a drawing made here, so no brand's pictures or words are in them.
 *   cd dashboard && node tests/design-pictures.mts [design ...]     needs `pnpm build` in the shop's folder first
 */
import { spawn } from "node:child_process"
import { createHash } from "node:crypto"
import { cpSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs"
import http from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { chromium } from "playwright-core"
import sharp from "sharp"
import { medusa } from "../../tests/web/medusa.mjs"

const root = new URL("../..", import.meta.url).pathname, PORT = 3480, SHOTS = 4870, FIRST = 4880
const box = (x: number, y: number, w: number, h: number, r: number, fill: string) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`
const round = (x: number, y: number, r: number, fill: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`
const line = (d: string, w: number, c: string) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
const shape = (d: string, fill: string) => `<path d="${d}" fill="${fill}"/>`
/** Each trade: its colours, its groups, and what it sells: a name, a price and a drawing of 600 by 600. */
type Thing = [name: string, price: number, group: number, drawing: string]
type Trade = { name: string; line: string; title: string; text: string; primary: string; accent: string; header: string; fonts: string; back: string[]; groups: string[]; things: Thing[] }
const trades: Record<string, Trade> = {
  market: { name: "Hill Street Stores", line: "Tools, paint and everything for the house", title: "Ready for the weekend?", text: "Tools and paint for every job.", primary: "#0f4c81", accent: "#f2a516", header: "#0f4c81", fonts: "mulish-worksans", back: ["#eef3f7", "#fdf4e3"], groups: ["Hand tools", "Paint", "Garden", "Lighting"], things: [
    ["Claw hammer", 85, 0, box(280, 210, 44, 300, 18, "#b3713a") + shape("M190 140h210q40 0 44 40v30H240q-50 0-90-46z", "#59636b")], ["Paint tin, white", 140, 1, box(180, 220, 240, 270, 14, "#d9dfe3") + box(180, 290, 240, 120, 0, "#0f4c81") + line("M190 225q110-160 220 0", 10, "#8a959c")],
    ["Watering can", 95, 2, box(210, 250, 200, 220, 26, "#3c8d63") + line("M210 330L90 230", 34, "#3c8d63") + line("M400 290q110 10 30 150", 24, "#2d6e4d")], ["Desk lamp", 210, 3, box(210, 470, 180, 26, 13, "#333c42") + line("M300 470L250 300L360 200", 18, "#333c42") + shape("M310 130l130 70-60 90-120-80z", "#f2a516")],
    ["Hand saw", 75, 0, shape("M80 330l330-90v120l-300 30z", "#aeb9c0") + box(390, 220, 130, 150, 40, "#c4512d")], ["Paint roller", 60, 1, box(130, 170, 300, 90, 30, "#f2a516") + line("M430 215h50v110H300v60", 14, "#59636b") + box(278, 380, 44, 130, 20, "#0f4c81")],
    ["Garden fork", 110, 2, line("M300 90v260M220 350h160M220 350v150M273 350v150M327 350v150M380 350v150", 18, "#59636b")], ["Ceiling light", 260, 3, line("M300 60v150", 10, "#333c42") + shape("M190 360a110 150 0 0 1 220 0z", "#d9dfe3") + round(300, 375, 34, "#f7cf6b")] ] },
  studio: { name: "Oak & Linen", line: "Furniture for calm rooms", title: "Room to breathe", text: "Soft shapes in wood and wool.", primary: "#3f5a4e", accent: "#d08a5b", header: "#ffffff", fonts: "figtree", back: ["#f1ece4", "#e6ebe4"], groups: ["Chairs", "Tables", "Lamps", "Storage"], things: [
    ["Lounge chair", 1450, 0, box(170, 180, 260, 210, 60, "#c98f68") + box(140, 330, 320, 100, 46, "#b67b55") + line("M190 430l-20 90M410 430l20 90", 16, "#6b4a33")], ["Round table", 1980, 1, `<ellipse cx="300" cy="230" rx="210" ry="46" fill="#a9794f"/>` + line("M300 270v200M210 500l90-60 90 60", 22, "#7d5636")],
    ["Paper lamp", 320, 2, `<ellipse cx="300" cy="280" rx="150" ry="170" fill="#fbf3e2"/>` + line("M170 220q130 40 260 0M150 290q150 44 300 0M172 360q128 38 256 0", 5, "#e2d3b5") + line("M300 40v70", 6, "#6b4a33")], ["Low cabinet", 2600, 3, box(100, 230, 400, 200, 18, "#3f5a4e") + line("M233 230v200M366 230v200", 5, "#2f443b") + line("M140 430v70M460 430v70", 16, "#6b4a33")],
    ["Dining chair", 690, 0, line("M210 130v380M390 330v180M210 330h180", 22, "#a9794f") + box(198, 150, 40, 130, 18, "#7d5636") + box(200, 310, 210, 40, 18, "#d9c7ae")], ["Side table", 540, 1, `<ellipse cx="300" cy="240" rx="130" ry="34" fill="#3f5a4e"/>` + line("M230 262l-20 230M370 262l20 230M300 270v230", 14, "#2f443b")],
    ["Floor lamp", 780, 2, shape("M210 200l40-120h100l40 120z", "#d08a5b") + line("M300 200v300M230 505h140", 14, "#4a4540")], ["Open shelf", 1250, 3, line("M170 100v410M430 100v410M170 150h260M170 270h260M170 390h260", 18, "#a9794f") + round(240, 238, 22, "#d08a5b") + box(330, 320, 50, 60, 6, "#3f5a4e")] ] },
  bloom: { name: "Petal Room", line: "Gentle care for skin and hair", title: "A quiet evening", text: "Oils and creams for the end of the day.", primary: "#a8506b", accent: "#d9a5a0", header: "#ffffff", fonts: "instrument-cabin", back: ["#fbf0ee", "#f4efe7"], groups: ["Face", "Hair", "Body", "Scent"], things: [
    ["Rose oil", 120, 0, box(230, 250, 140, 230, 26, "#c9788c") + box(272, 190, 56, 66, 8, "#6d3546") + box(284, 110, 32, 90, 14, "#d9a5a0")], ["Hair balm", 95, 1, box(170, 300, 260, 160, 34, "#f0d9cf") + box(160, 250, 280, 70, 20, "#a8506b")],
    ["Body cream", 110, 2, shape("M220 180h160l-20 320H240z", "#e9c6bd") + box(236, 130, 128, 56, 12, "#6d3546")], ["Evening scent", 340, 3, box(200, 240, 200, 240, 18, "#e8b9a6") + box(262, 170, 76, 74, 8, "#7d5b3a") + box(230, 320, 140, 70, 4, "#fbf0ee")],
    ["Face mist", 85, 0, box(240, 200, 120, 290, 40, "#d7e2d6") + box(256, 120, 88, 90, 10, "#a8506b")], ["Wooden brush", 70, 1, `<ellipse cx="300" cy="220" rx="90" ry="130" fill="#c79a6b"/>` + box(280, 340, 40, 180, 18, "#a57a4e") + round(270, 190, 9, "#6d3546") + round(330, 190, 9, "#6d3546") + round(300, 240, 9, "#6d3546")],
    ["Soap, three bars", 60, 2, box(150, 360, 300, 90, 30, "#e9c6bd") + box(170, 270, 260, 90, 30, "#d7e2d6") + box(190, 180, 220, 90, 30, "#f0dfb8")], ["Scented candle", 130, 3, box(190, 260, 220, 220, 20, "#6d3546") + box(220, 320, 160, 80, 4, "#f4efe7") + shape("M300 160q46 50 0 92q-46-42 0-92z", "#e79a4d")] ] },
  volt: { name: "Circuit House", line: "Electronics, with the numbers that matter", title: "Hear every detail", text: "Headphones and speakers in one place.", primary: "#1657d6", accent: "#ff5a1f", header: "#0d1320", fonts: "urbanist-worksans", back: ["#eef1f6", "#e6ebf5"], groups: ["Audio", "Phones", "Computers", "Cameras"], things: [
    ["Headphones", 890, 0, line("M150 330a150 170 0 0 1 300 0", 30, "#1d2534") + box(115, 310, 80, 160, 34, "#1657d6") + box(405, 310, 80, 160, 34, "#1657d6")], ["Phone, 6 inch", 3200, 1, box(200, 90, 200, 420, 34, "#1d2534") + box(214, 120, 172, 350, 14, "#7fb0ff")],
    ["Laptop, 14 inch", 7400, 2, box(130, 150, 340, 230, 16, "#1d2534") + box(148, 168, 304, 194, 6, "#8fc2ff") + shape("M80 390h440l24 50H56z", "#aab4c3")], ["Camera", 5100, 3, box(110, 210, 380, 250, 32, "#1d2534") + round(300, 335, 92, "#5a6679") + round(300, 335, 58, "#101725") + box(170, 170, 100, 50, 10, "#1d2534") + round(440, 255, 14, "#ff5a1f")],
    ["Speaker", 640, 0, box(180, 100, 240, 400, 28, "#2a3448") + round(300, 210, 54, "#5a6679") + round(300, 370, 88, "#5a6679") + round(300, 370, 34, "#1d2534")], ["Earbuds", 420, 1, box(190, 300, 220, 170, 60, "#dfe5ee") + round(245, 220, 40, "#1d2534") + round(355, 220, 40, "#1d2534")],
    ["Keyboard", 380, 2, box(70, 220, 460, 180, 20, "#2a3448") + [0, 1, 2].flatMap((r) => [0, 1, 2, 3, 4, 5, 6, 7].map((c) => box(94 + c * 52, 240 + r * 48, 42, 38, 6, r === 1 && c === 3 ? "#ff5a1f" : "#8d99ad"))).join("")], ["Lens", 2300, 3, box(200, 130, 200, 340, 22, "#1d2534") + box(190, 220, 220, 70, 8, "#5a6679") + `<ellipse cx="300" cy="135" rx="86" ry="26" fill="#7fb0ff"/>`] ] },
  folio: { name: "Corner Books", line: "Books worth keeping", title: "New this month", text: "Stories, atlases and cook books.", primary: "#b3261e", accent: "#1f3a5f", header: "#ffffff", fonts: "albert-sans", back: ["#f4efe4", "#e9edf2"], groups: ["Novels", "Children", "Cooking", "Travel"], things: ([["The Salt Road", 75, 0, "#b3261e", "#f3d9a4"], ["Nine Small Boats", 60, 1, "#2b6f8f", "#f5c84c"], ["A Year of Bread", 140, 2, "#d79a3c", "#5b2f14"], ["Maps of the Coast", 180, 3, "#1f3a5f", "#dfe8ef"], ["Letters to June", 68, 0, "#4b5b3c", "#efe3c8"], ["The Kind Lion", 55, 1, "#e08a2e", "#7a2e12"], ["One Pot", 120, 2, "#7d2d3a", "#f4d2c4"], ["Night Trains", 95, 3, "#26233f", "#e3b341"]] as const).map(([n, p, g, c, d], i): Thing => [n, p, g,
      box(170, 90, 260, 400, 4, c) + box(170, 90, 22, 400, 4, "rgb(0 0 0 / .18)") + (i % 2 ? round(314, 330, 74, d) + box(230, 150, 168, 14, 2, d) + box(230, 180, 110, 14, 2, d) : box(222, 360, 178, 14, 2, d) + box(222, 390, 120, 14, 2, d) + shape("M222 310l60-110 50 70 30-40 42 80z", d))]) },
  clay: { name: "Kiln & Hand", line: "Pots thrown and fired by hand", title: "Fired this week", text: "Every glaze comes out a little different.", primary: "#8f4b2e", accent: "#5f7161", header: "#f6efe6", fonts: "mulish-worksans", back: ["#f3e9dd", "#ebe6da"], groups: ["Bowls", "Vases", "Cups", "Plates"], things: [
    ["Deep bowl", 160, 0, shape("M110 250h380q-10 190-190 200q-180-10-190-200z", "#b9704b") + `<ellipse cx="300" cy="250" rx="190" ry="36" fill="#7d4a30"/>`], ["Tall vase", 280, 1, shape("M260 100h80q0 80 60 170q40 200-60 240h-80q-100-40-60-240q60-90 60-170z", "#5f7161")],
    ["Cup, speckled", 65, 2, box(180, 220, 200, 230, 36, "#e9dcc6") + line("M380 270q100 0 80 80q-10 60-80 56", 24, "#e9dcc6") + [[220, 280], [270, 340], [330, 270], [300, 400], [240, 390], [350, 360]].map(([x, y]) => round(x!, y!, 6, "#8f4b2e")).join("")], ["Dinner plate", 120, 3, round(300, 300, 200, "#cdb79a") + round(300, 300, 140, "#bda685")],
    ["Rice bowl", 90, 0, shape("M150 270h300q-10 150-150 160q-140-10-150-160z", "#5f7161") + `<ellipse cx="300" cy="270" rx="150" ry="28" fill="#43524a"/>` + box(250, 428, 100, 24, 8, "#43524a")], ["Bottle vase", 210, 1, shape("M275 90h50v150q100 50 90 160q-6 100-115 104q-109-4-115-104q-10-110 90-160z", "#c98a5e")],
    ["Espresso cup", 48, 2, box(210, 260, 160, 160, 34, "#8f4b2e") + line("M370 300q70 0 56 56q-8 40-56 38", 18, "#8f4b2e") + `<ellipse cx="290" cy="450" rx="150" ry="22" fill="#b9704b"/>`], ["Small plate", 70, 3, round(300, 300, 170, "#8d9c8c") + round(300, 300, 112, "#7c8c7c") + line("M240 300q60-60 120 0", 8, "#eef0ea")] ] },
  atlas: { name: "Harbour & Sons", line: "Equipment for workshops everywhere", title: "Built for daily work", text: "Machines and parts, with every fact beside them.", primary: "#0b3b8c", accent: "#e8a317", header: "#0b3b8c", fonts: "plex-sans", back: ["#f1f4f9", "#f7f3ea"], groups: ["Machines", "Pumps", "Safety", "Parts"], things: [
    ["Sewing machine", 1850, 0, box(110, 420, 380, 60, 14, "#0b3b8c") + box(380, 170, 80, 260, 20, "#0b3b8c") + box(140, 170, 300, 80, 24, "#0b3b8c") + box(150, 240, 50, 110, 8, "#7f8ea6") + line("M175 350v66", 8, "#59636b") + round(465, 260, 40, "#e8a317")], ["Water pump", 1240, 1, box(150, 250, 240, 170, 60, "#0b3b8c") + round(400, 335, 90, "#e8a317") + round(400, 335, 40, "#a87208") + box(375, 150, 50, 100, 8, "#59636b") + box(130, 430, 330, 28, 8, "#333c42")],
    ["Safety helmet", 90, 2, shape("M130 370a170 190 0 0 1 340 0z", "#e8a317") + box(100, 365, 400, 36, 18, "#c98a0c") + box(276, 176, 48, 190, 18, "#f3bf4f")], ["Ball bearing", 45, 3, round(300, 300, 190, "#8d9bb0") + round(300, 300, 150, "#dfe5ee") + [0, 1, 2, 3, 4, 5, 6, 7].map((k) => round(300 + 122 * Math.cos(k * Math.PI / 4), 300 + 122 * Math.sin(k * Math.PI / 4), 28, "#59667c")).join("") + round(300, 300, 88, "#8d9bb0") + round(300, 300, 56, "#f1f4f9")],
    ["Power drill", 560, 0, box(130, 180, 270, 110, 36, "#0b3b8c") + box(400, 215, 50, 40, 6, "#59636b") + line("M450 235h80", 12, "#8d9bb0") + shape("M180 280h100l20 170H200z", "#e8a317") + box(180, 440, 150, 60, 12, "#333c42")], ["Garden pump", 620, 1, box(200, 180, 200, 250, 40, "#2d6e8f") + box(240, 110, 120, 80, 14, "#333c42") + line("M400 330h90v80", 34, "#59636b") + box(170, 430, 260, 34, 10, "#333c42")],
    ["Work gloves", 38, 2, shape("M200 480V300l-60-60q-10-40 30-36l60 50V130q26-30 50 0q26-30 50 0q26-26 50 6q30-16 40 20v324z", "#e8a317") + box(196, 430, 226, 60, 10, "#0b3b8c")], ["Drive belt", 52, 3, `<rect x="110" y="190" width="380" height="220" rx="110" fill="none" stroke="#333c42" stroke-width="40"/>` + `<rect x="110" y="190" width="380" height="220" rx="110" fill="none" stroke="#8d9bb0" stroke-width="6" stroke-dasharray="14 12"/>`] ] },
}

const wanted = process.argv.slice(2), names = Object.keys(trades).filter((n) => !wanted.length || wanted.includes(n))
const drawn = new Map<string, Buffer>()
const draw = (inside: string, back: string, w = 600, h = 600, at = "") => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="${back}"/><g transform="${at}">${inside}</g></svg>`)).png().toBuffer()
const pictures = http.createServer((q, r) => { const b = drawn.get(q.url!); r.writeHead(b ? 200 : 404, { "content-type": "image/png" }); r.end(b) }).listen(SHOTS)
const kept = join(tmpdir(), "shop-pictures"); mkdirSync(kept, { recursive: true })
/** An uploaded picture, as the shop keeps one. */
const own = async (png: Buffer, w: number, h: number) => { const b = await sharp(png).webp().toBuffer(), hash = createHash("sha256").update(b).digest("hex"); writeFileSync(join(kept, hash), b); return `own:///${hash}/${w}x${h}/banner.webp` }

const shops = [], backs = [], env: Record<string, string> = {}
for (const [n, id] of names.entries()) {
  const t = trades[id]!, back = medusa(FIRST + n, "http://pay.localhost:9922"), goods = []
  for (const [i, [title, price, group, inside]] of t.things.entries()) {
    const path = `/${id}/${i}.png`; drawn.set(path, await draw(inside, t.back[i % 2]!))
    const thumbnail = `http://127.0.0.1:${SHOTS}${path}`
    goods.push({ id: `prod_${id}_${i}`, title, handle: title.toLowerCase().replace(/[^a-z0-9]+/g, "-"), description: "", thumbnail, images: [{ url: thumbnail }], categories: [{ id: `cat_${id}_${group}`, name: t.groups[group] }], metadata: {}, created_at: `2026-12-${10 + i}T00:00:00Z`, updated_at: "2026-12-20T00:00:00Z",
      variants: [{ id: `variant_${id}_${i}`, title: "One", sku: `${id}-${i}`, manage_inventory: true, allow_backorder: false, inventory_quantity: 20, calculated_price: { calculated_amount: price, currency_code: "ghs" }, prices: [] }] })
  }
  back.state.more = goods
  back.state.categories = t.groups.map((name, i) => ({ id: `cat_${id}_${i}`, name, handle: name.toLowerCase().replace(/ /g, "-"), description: "", parent_category_id: null, rank: i, metadata: null }))
  // Two designs show the middle of a wide picture and one its left side, the others its right side.
  const wide = async (thing: number, colour: string) => own(await draw(t.things[thing]![3], colour, 1600, 800, `translate(${{ market: 455, volt: 455, atlas: 180 }[id] ?? 900} 60) scale(1.15)`), 1600, 800)
  const banner = async (thing: number, colour: string, title: string, text: string) => ({ title: { en: title }, text: { en: text }, picture: { src: await wide(thing, colour), alt: { en: title } }, button: { label: { en: "See them" }, to: "/products" } })
  env[`${id.toUpperCase()}_MEDUSA_URL`] = `http://127.0.0.1:${FIRST + n}`; backs.push(back)
  shops.push({ id, name: t.name, publicOrigin: `http://${id}.localhost:${PORT}`, publicPath: "", hosts: [`${id}.localhost:${PORT}`], medusa: { urlEnv: `${id.toUpperCase()}_MEDUSA_URL`, publishableKeyEnv: "ANY_KEY" }, defaultLanguage: "en", languages: ["en"], checkoutCountries: ["gh"],
    brand: { design: id, primary: t.primary, accent: t.accent, header: t.header, fonts: t.fonts, tagline: { en: t.line } }, seo: { indexedCountries: [] }, media: { hosts: ["127.0.0.1"], offline: false },
    content: { home: [{ kind: "banners", banners: [await banner(0, t.back[0]!, t.title, t.text), await banner(3, t.back[1]!, t.groups[3]!, t.line)] }, { kind: "categories" }, { kind: "newest" }, { kind: "shelves" }] } })
}
const file = join(mkdtempSync(join(tmpdir(), "designs-")), "shops.json"); writeFileSync(file, JSON.stringify(shops))
// The standalone build leaves its styles and scripts beside it.
cpSync(join(root, ".next/static"), join(root, ".next/standalone/.next/static"), { recursive: true })
const app = spawn("node", [".next/standalone/server.js"], { cwd: root, stdio: ["ignore", "ignore", "inherit"], env: { ...process.env, ...env, NODE_ENV: "production", PORT: String(PORT), HOSTNAME: "0.0.0.0", STOREFRONTS_FILE: file, ANY_KEY: "pk", SESSION_SECRET: "test-only" } })
const browser = await chromium.launch({ executablePath: process.env.CHROME })
try {
  for (let i = 0; i < 100; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/healthz`)).ok) break } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 200)) }
  await Promise.all(names.map(async (id) => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 960 }, reducedMotion: "reduce" })
    // The build may name another address for its own files.
    await page.route("**/_next/**", async (r) => { const u = new URL(r.request().url()), got = await fetch(`http://127.0.0.1:${PORT}${u.pathname}${u.search}`); await r.fulfill({ status: got.status, headers: { "content-type": got.headers.get("content-type") ?? "", "access-control-allow-origin": "*" }, body: Buffer.from(await got.arrayBuffer()) }) })
    await page.goto(`http://${id}.localhost:${PORT}/gh/en`, { waitUntil: "networkidle" })
    await page.waitForTimeout(500)
    await sharp(await page.screenshot()).resize(640).webp({ quality: 80 }).toFile(join(root, "dashboard/src/designs", `${id}.webp`))
    console.log(id)
  }))
} finally { await browser.close(); app.kill(); pictures.close(); for (const b of backs) { b.server.close(); b.server.closeAllConnections() } }
