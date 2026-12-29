import { existsSync, readdirSync, readFileSync } from "node:fs"
import { renderToStaticMarkup } from "react-dom/server"
import { expect, it, vi } from "vitest"
import { parseStorefronts } from "@/lib/config"
import { designNames } from "@/settings/brand"

vi.mock("next/font/google", () => { const font = () => ({ variable: "f" }); return { Albert_Sans: font, Inter: font, Cabin: font, Figtree: font, IBM_Plex_Sans: font, Instrument_Sans: font, Mulish: font, Urbanist: font, Work_Sans: font } })
const { Shell } = await import("@/components")
const { partsOf } = await import("@/components/designs")
const { themePartsOf } = await import("@/themes/parts")
const { themeOf } = await import("@/themes/registry")

const raw = JSON.parse(readFileSync("config/test.json", "utf8"))
const shopWith = (design?: string) => parseStorefronts([{ ...raw[0], brand: { ...raw[0].brand, ...(design ? { design } : {}) } }])[0]!
/** The start of every rule that stands on its own or directly in a media query, comments left out. */
function outer(css: string) {
  const starts: string[] = [], open: boolean[] = []
  let from = 0
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, "")
  for (let i = 0; i < plain.length; i++) {
    if (plain[i] === "{") {
      const start = plain.slice(from, i).trim(), media = start.startsWith("@media")
      if (!open.includes(true) && !media) starts.push(start)
      open.push(open.includes(true) || !media)
      if (media) from = i + 1
    }
    if (plain[i] === "}") { open.pop(); if (!open.includes(true)) from = i + 1 }
  }
  return starts
}

it("gives a shop that names no design the first one, and refuses a name nobody made", () => {
  expect(shopWith().brand.design).toBe("market")
  expect(() => shopWith("brutalist")).toThrow()
})
it.each(designNames)("writes %s on the page and finds every part of its frame and its home page", async (design) => {
  const shop = shopWith(design)
  expect(renderToStaticMarkup(<Shell shop={shop} lang="en">x</Shell>)).toContain(`data-design="${design}"`)
  const { many, kinds, ...parts } = partsOf(shop), { many: row, rails, stories, ...small } = await themePartsOf(shop)
  expect(Object.values({ ...parts, ...small }).every((part) => typeof part === "function")).toBe(true)
  for (const n of [many, kinds, row, rails, stories]) expect(n).toBeGreaterThan(1)
  // Market alone has the usual home page, with parts of its own.
  expect(typeof (await themeOf(shop))?.Home).toBe(design === "market" ? "undefined" : "function"); expect(parts.Lead.name).toBe(design === "market" ? "MarketLead" : "Lead")
})
/** A theme of its own (src/themes) keeps its styles beside its pages; the older designs have one file each. */
const stylesOf = (design: string) => existsSync(`src/themes/${design}/styles`) ? { files: readdirSync(`src/themes/${design}/styles`).map((f) => `src/themes/${design}/styles/${f}`), from: `"@/themes/${design}/style"` } : { files: [`src/components/designs/${design}.css`], from: `"./${design}.style"` }
it.each(designNames)("keeps the styles of %s to itself", (design) => {
  const { files, from } = stylesOf(design)
  expect(readFileSync("src/components/designs/styles.tsx", "utf8")).toContain(from)
  // Every selector of a list needs the name. A comma inside :is() or :not() doesn't start another selector.
  for (const file of files) for (const start of outer(readFileSync(file, "utf8")).flatMap((x) => x.split(/,(?![^()]*\))/))) expect(start.trim(), file).toMatch(new RegExp(`^(\\[data-design="${design}"\\].*|@keyframes ${design}-[a-z-]+)$`, "s"))
})
