import { existsSync, readFileSync } from "node:fs"
import { renderToStaticMarkup } from "react-dom/server"
import { expect, it, vi } from "vitest"
import { parseStorefronts } from "@/lib/config"
import { designNames } from "@/settings/brand"

vi.mock("next/font/google", () => { const font = () => ({ variable: "f" }); return { Albert_Sans: font, Inter: font, Cabin: font, Figtree: font, Instrument_Sans: font, Mulish: font, Urbanist: font, Work_Sans: font } })
const { Shell } = await import("@/components")
const { partsOf } = await import("@/components/designs")

const raw = JSON.parse(readFileSync("config/test.json", "utf8"))
const shopWith = (design?: string) => parseStorefronts([{ ...raw[0], brand: { ...raw[0].brand, ...(design ? { design } : {}) } }])[0]!
/** The start of every rule that stands on its own, comments left out. */
function outer(css: string) {
  const starts: string[] = []
  let depth = 0, from = 0
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, "")
  for (let i = 0; i < plain.length; i++) {
    if (plain[i] === "{" && depth++ === 0) starts.push(plain.slice(from, i).trim())
    if (plain[i] === "}" && --depth === 0) from = i + 1
  }
  return starts
}

it("gives a shop that names no design the first one, and refuses a name nobody made", () => {
  expect(shopWith().brand.design).toBe("market")
  expect(() => shopWith("brutalist")).toThrow()
})
it.each(designNames)("writes %s on the page and finds every part of its frame", (design) => {
  const shop = shopWith(design)
  expect(renderToStaticMarkup(<Shell shop={shop} lang="en">x</Shell>)).toContain(`data-design="${design}"`)
  const { order, many, rails, ...parts } = partsOf(shop)
  expect(Object.values(parts).every((part) => typeof part === "function")).toBe(true); expect(order.length).toBeGreaterThan(0); expect(many).toBeGreaterThan(1); expect(rails).toBeGreaterThan(1)
})
it.each(designNames.filter((d) => d !== "market"))("keeps the styles of %s to itself", (design) => {
  const file = `src/components/designs/${design}.css`
  expect(existsSync(file)).toBe(true)
  expect(readFileSync("src/components/designs/styles.tsx", "utf8")).toContain(`"./${design}.style"`)
  for (const start of outer(readFileSync(file, "utf8"))) expect(start).toMatch(new RegExp(`^(\\[data-design="${design}"\\][^,]*|@keyframes ${design}-[a-z-]+)$`))
})
