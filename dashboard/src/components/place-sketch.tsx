"use client"
import { useFormFields } from "@payloadcms/ui"
import { MENU_PLACES, type MenuPlace } from "@/settings/menus"

const SAYS: Record<MenuPlace, string> = {
  header: "The header's links also stand in the menu that opens, because a phone has no other room for them.",
  side: "What opens when a customer presses the menu button. It takes the place of the header's links there.",
  top: "One line, for a few short links such as following an order.",
  beside: "Beside every page and article of the shop. On a phone it stands below the text.",
  footer: "Up to four menus stand here side by side. Once one is public, all links at the bottom come from them.",
}
/** Boxes on a drawing of a shop's page, 120 wide. */
const COMPUTER: Record<MenuPlace, [number, number, number, number]> = { top: [4, 4, 112, 5], header: [30, 12, 56, 7], side: [4, 21, 32, 42], beside: [84, 26, 32, 30], footer: [4, 66, 112, 14] }
const PHONE: Record<MenuPlace, [number, number, number, number]> = { top: [40, 4, 40, 5], header: [40, 19, 29, 44], side: [40, 19, 29, 44], beside: [43, 48, 34, 14], footer: [40, 66, 40, 14] }

/** Under the choice of a place: a drawing of where that is, on the screens the menu is for. */
export function PlaceSketch() {
  const chosen = useFormFields(([f]) => f.place?.value) as MenuPlace | undefined, screens = useFormFields(([f]) => f.screens?.value), place = chosen && Object.hasOwn(MENU_PLACES, chosen) ? chosen : "header"
  const draw = (at: typeof COMPUTER, x: number, w: number) => {
    const [bx, by, bw, bh] = at[place]
    return <svg viewBox={`${x} 0 ${w} 84`} height="84" aria-hidden="true"><rect x={x + 1} y="1" width={w - 2} height="82" rx="4" className="sheet" />
      <path d={w > 60 ? "M6 15.500h16M92 15.500h22M6 32h72M6 40h72M6 48h60" : "M42 14h14M44 26h32M44 34h32M44 42h24"} /><rect x={bx} y={by} width={bw} height={bh} rx="2" className="here" /></svg>
  }
  return <div className="place-sketch">{screens !== "phone" && draw(COMPUTER, 0, 120)}{screens !== "computer" && draw(PHONE, 37, 46)}<p>{SAYS[place]}</p></div>
}
