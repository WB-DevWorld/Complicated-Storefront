import type { Design } from "@/settings/brand"

/** A small drawing of a shop's front in its own colours and shapes, so that staff know it at a glance. Not a picture of the real shop. */
type Colours = { primary?: string | null; accent?: string | null; header?: string | null } | null | undefined
const ROUND: Partial<Record<Design, number>> = { studio: 10, bloom: 4, clay: 14, folio: 0 }
/** The header of a design that has its own and doesn't use the shop's header colour. */
export const HEAD: Partial<Record<Design, string>> = { studio: "#fbf9f2", volt: "#f5f5f5", folio: "#ffffff", clay: "#ffffff" }
const hex = (v: string | null | undefined, or: string) => (/^#[0-9a-fA-F]{6}$/.test(v ?? "") ? v! : or)
/** Black or white, whichever is easier to read on it. */
export const inkOn = (colour: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(colour.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! > 0.179 ? "#14191c" : "#ffffff"
}
export function Front({ name, logo, colours, design }: { name: string; logo?: string; colours: Colours; design: Design }) {
  const header = HEAD[design] ?? hex(colours?.header, "#ffffff"), primary = hex(colours?.primary, "#4b5963"), accent = hex(colours?.accent, "#9fadb5")
  return <div className="desk-front" aria-hidden="true" style={{ "--head": header, "--ink": inkOn(header), "--main": primary, "--on-main": inkOn(primary), "--second": accent, "--round": `${ROUND[design] ?? 6}px` } as React.CSSProperties}>
    <div className="desk-front__head">{logo ? <img src={logo} alt="" /> : <b>{name}</b>}<i /><i /><i /></div>
    <div className="desk-front__banner"><span /><em /></div>
    <div className="desk-front__goods"><i /><i /><i /><i /></div>
  </div>
}
