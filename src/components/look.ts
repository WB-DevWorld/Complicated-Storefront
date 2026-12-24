import type { CSSProperties } from "react"
import type { Storefront } from "@/lib/config"

const INK = "#1d2433"
const parts = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]
const hex = (rgb: number[]) => `#${rgb.map((n) => Math.round(n).toString(16).padStart(2, "0")).join("")}`

function luminance(colour: string) {
  const [r, g, b] = parts(colour).map((n) => { const c = n / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}
/** White, dark or black words, the first that reads well on a shop's colour. One of them always does. */
export const wordsOn = (colour: string) => ["#ffffff", INK].find((c) => contrast(colour, c) >= 4.5) ?? "#000000"
/** The shop's colour, darkened only as far as links on a light page need (WCAG AA). */
export function asWords(colour: string, page = "#f4f5f7") {
  let c = colour
  for (let i = 0; i < 40 && contrast(c, page) < 4.5; i++) c = hex(parts(c).map((n) => n * 0.93))
  return c
}

/** An operator may choose any colours. These keep every pair of them readable. */
export function colours({ brand }: Storefront) {
  return {
    "--primary": brand.primary, "--on-primary": wordsOn(brand.primary), "--link": asWords(brand.primary),
    "--accent": brand.accent, "--on-accent": wordsOn(brand.accent), "--header": brand.header, "--on-header": wordsOn(brand.header), "--header-deep": asWords(brand.header, "#ffffff"),
  } as CSSProperties
}
