/**
 * Plain colour names only, in the shop's languages. A maker's own shade, such as "Sand Dune", has no dot:
 * a guess would mislead somebody who buys paint by it.
 */
const PLAIN: Record<string, string> = {
  white: "#ffffff", black: "#111111", grey: "#8a8d91", gray: "#8a8d91", silver: "#c4c7cb", red: "#c8202b", orange: "#ee7b1a", yellow: "#f5cf1c", green: "#2d8a3e", blue: "#1f5fbf",
  navy: "#1b2a55", purple: "#6d3a9c", pink: "#ec86ae", brown: "#6f4527", beige: "#e2d3b5", cream: "#f6ecd0", gold: "#c9a13a",
  blanc: "#ffffff", noir: "#111111", gris: "#8a8d91", argent: "#c4c7cb", rouge: "#c8202b", jaune: "#f5cf1c", vert: "#2d8a3e", bleu: "#1f5fbf", violet: "#6d3a9c", rose: "#ec86ae", marron: "#6f4527", or: "#c9a13a",
}
export const isColour = (option: string | null | undefined) => /\b(colou?r|couleur)\b/i.test(option ?? "")
export const plainColour = (value: string): string | undefined => PLAIN[value.trim().toLowerCase()]

/** A dot of the colour, always beside its name. */
export function Swatch({ value }: { value: string }) {
  const colour = plainColour(value)
  return colour ? <span className="swatch" style={{ background: colour }} aria-hidden /> : null
}
