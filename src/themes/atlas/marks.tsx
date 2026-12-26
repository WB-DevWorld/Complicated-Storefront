/** This theme's own drawings, in the same line as the shared icons. */
const paths = {
  cart: "M3 4h2.500l2.200 11h10.600l2-8H6.400M9 18.500a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3ZM17 18.500a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3Z",
  chat: "M12 3.500a8.500 8.500 0 0 0-7.300 12.800L3.500 20.500l4.300-1.100A8.500 8.500 0 1 0 12 3.500ZM8.500 10.500h7M8.500 13.500h4.500",
  mail: "M3 6h18v12H3zM3.500 6.500 12 13l8.500-6.500",
  globe: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3 12h18M12 3c2.500 2.500 3.800 5.500 3.800 9s-1.300 6.500-3.800 9c-2.500-2.500-3.800-5.500-3.800-9S9.500 5.500 12 3Z",
  check: "M5 12.500l4.500 4.500L19 7.500",
  bolt: "M13 3 5 13.500h6L10 21l8.500-11h-6L13 3Z",
  gear: "M12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7ZM12 3v2.500M12 18.500V21M3 12h2.500M18.500 12H21M5.600 5.600l1.800 1.800M16.600 16.600l1.800 1.800M18.400 5.600l-1.800 1.800M7.400 16.600l-1.800 1.800",
  drop: "M12 3.500s6 6.300 6 10.700a6 6 0 1 1-12 0C6 9.800 12 3.500 12 3.500Z",
  scale: "M7 8h10l3 12H4L7 8ZM12 8a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5Z",
  ruler: "M3 15.500 15.500 3 21 8.500 8.500 21 3 15.500ZM7 11.500l2 2M10 8.500l2 2M13 5.500l2 2",
  colour: "M12 3a9 9 0 1 0 0 18c1.500 0 2-1 1.500-2.200-.6-1.600.4-2.800 2-2.800H18a3 3 0 0 0 3-3c0-5.500-4-10-9-10ZM7.500 12v.1M9.500 7.800v.1M14.500 7.800v.1",
  box: "M4 7.500 12 3l8 4.500v9L12 21l-8-4.500v-9ZM4 7.500l8 4.500 8-4.500M12 12v9",
  shield: "M12 3l8 3v6c0 5-3.500 7.500-8 9-4.500-1.500-8-4-8-9V6l8-3ZM8.500 12l2.500 2.500 4.500-5",
  truck: "M2 6h12v11H2zM14 10h4l4 4v3h-8M7 15.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM17.500 15.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z",
  tag: "M4 4h8l9 9-8 8-9-9V4ZM8 7.500v.500",
  tools: "M14.500 6.500a4 4 0 0 1 5-3.800l-2.500 2.500 1.800 1.800 2.500-2.500a4 4 0 0 1-5.600 4.600L7 17.800a2 2 0 0 1-2.800-2.800l8.700-8.700M4 4l5 5M15 15l5 5",
  info: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 11v5.500M12 7.500v.500",
  ask: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM9.500 9.500a2.500 2.500 0 1 1 3.700 2.200c-.800.500-1.200 1-1.200 1.800M12 16.500v.100",
  read: "M4 5h6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4V5ZM20 5h-6a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h6V5Z",
  whatsapp: "M12 3a9 9 0 0 0-7.700 13.600L3 21l4.500-1.200A9 9 0 1 0 12 3ZM8.800 7.800c-1.200 1-.700 3 1.300 5.100 2.100 2.100 4.200 2.800 5.300 1.600l.500-1-2-1.300-1 1c-1.300-.600-2.200-1.500-2.800-2.800l1-1L9.800 7.300l-1 .500Z",
  arrow: "M4 12h15M13 6l6 6-6 6",
  bars: "M6 20v-7M12 20V4M18 20v-10",
  sun: "M12 7.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9ZM12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M18.700 5.300l-1.400 1.400M6.700 17.300l-1.400 1.400",
  building: "M5 21V4h10v17M15 9h4v12M3 21h18M8 8h1M11 8h1M8 12h1M11 12h1M8 16h1M11 16h1",
} as const
/** Filled ones, for a pale circle or a line of small facts. */
const solid = {
  gears: "M10.08 5.06L10.38 2.54L13.62 2.54L13.92 5.06L15.55 5.74L17.54 4.16L19.84 6.46L18.26 8.45L18.94 10.08L21.46 10.38L21.46 13.62L18.94 13.92L18.26 15.55L19.84 17.54L17.54 19.84L15.55 18.26L13.92 18.94L13.62 21.46L10.38 21.46L10.08 18.94L8.45 18.26L6.46 19.84L4.16 17.54L5.74 15.55L5.06 13.92L2.54 13.62L2.54 10.38L5.06 10.08L5.74 8.45L4.16 6.46L6.46 4.16L8.45 5.74ZM12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7Z",
  flash: "M13.500 2 4.500 13.500H11L9.500 22l9.500-12h-6.500L13.500 2Z",
  sturdy: "M12 2 4 5v6.500c0 5 3.400 8.600 8 10.500 4.600-1.900 8-5.500 8-10.500V5l-8-3ZM12.800 5.200V18.700c2.800-1.500 4.700-3.900 4.700-7.200V7l-4.700-1.800Z",
  proof: "M12 2 4 5v6.500c0 5 3.400 8.600 8 10.500 4.600-1.900 8-5.500 8-10.500V5l-8-3ZM10.900 15.800l5.900-5.900-1.500-1.500-4.400 4.400-2-2-1.500 1.500 3.500 3.500Z",
  dots: "M3 3h4v4H3ZM10 3h4v4h-4ZM17 3h4v4h-4ZM3 10h4v4H3ZM10 10h4v4h-4ZM17 10h4v4h-4ZM3 17h4v4H3ZM10 17h4v4h-4ZM17 17h4v4h-4Z",
  star: "M12 2.500l2.900 6.100 6.600.900-4.800 4.600 1.200 6.600L12 17.500l-5.900 3.200 1.200-6.600L2.500 9.500l6.600-.900L12 2.500Z",
  flame: "M12.500 2c.500 3.500 5.500 5.800 5.500 11.500a6 6 0 0 1-12 0c0-2.500 1.300-4.300 2.500-5.500.200 1.500.800 2.500 1.700 3C10 8 10.500 4.500 12.500 2Z",
  water: "M12 2.500s6.500 6.800 6.500 11.700a6.500 6.500 0 1 1-13 0C5.500 9.300 12 2.500 12 2.500Z",
  phone: "M6 3h3l2 5-2.500 1.500a11 11 0 0 0 6 6L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3Z",
  store: "M4 3h16l1.500 6H20v12h-6v-6h-4v6H4V9H2.500L4 3ZM6.500 11v2.500h3V11h-3ZM14.500 11v2.500h3V11h-3Z",
  staff: "M12 2.500a6.500 6.500 0 0 0-6.500 6.500v3.500a1.800 1.800 0 0 0 2.700 1.500V9.500a3.800 3.800 0 0 1 7.600 0V14a1.800 1.800 0 0 0 .900.300c-.500 1.300-1.700 2.200-3.700 2.400v1.500C7.500 18 4 19.500 3.500 22h17c-.400-2-2.300-3.300-5.200-3.800 1.900-.900 3-2.500 3.200-4.700V9A6.500 6.500 0 0 0 12 2.500ZM12 7.700A2.300 2.300 0 0 0 9.700 10v2a2.300 2.300 0 0 0 4.600 0v-2A2.300 2.300 0 0 0 12 7.700Z",
} as const
type Solid = keyof typeof solid
export type MarkName = keyof typeof paths | Solid
export function Mark({ name }: { name: MarkName }) {
  return <svg className={name in solid ? "icon solid" : "icon"} viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={name in solid ? solid[name as Solid] : paths[name as keyof typeof paths]} /></svg>
}
/** The drawing that suits a specification. Its code says it best: names are typed and translated. */
const SUITS: [RegExp, MarkName][] = [
  [/warrant|guarant|garant/i, "proof"], [/material|construction|standard|certif|mat.riau|norme/i, "sturdy"], [/colou?r|finish|couleur|finition/i, "colour"],
  [/connect|power|watt|volt|amp|battery|puissance|tension|batterie|raccord/i, "flash"],
  [/weight|load|poids|charge/i, "scale"], [/size|length|width|height|diameter|dimension|thickness|taille|longueur|largeur|hauteur|diam|épaisseur/i, "ruler"],
  [/flow|water|volume|capacity|débit|eau|capacité/i, "water"], [/pack|quantity|content|emballage|contenu/i, "box"],
]
const suits = (word: string) => SUITS.find(([words]) => words.test(word))?.[1]
export const markFor = (name: string, code = ""): MarkName => suits(code) ?? suits(name) ?? "gears"
/** The drawing that suits a short line of a product's own. Nothing where no word gives one away. */
const SAYS: [RegExp, MarkName][] = [
  [/warrant|guarant|garant/i, "proof"], [/^made in|^fabriqué/i, "globe"], [/\d ?(W|kW|V|A|Ah|mAh)\b|lumen|battery|connect|quick/, "flash"], [/\blight\b|bright|lumière/i, "sun"],
  [/\d.*\b(long|wide|thick|mm|cm|inch|inches|ft)\b|marking|size/i, "ruler"], [/steel|iron|brass|copper|alumin|durable|strong|heavy.duty|acier/i, "sturdy"], [/water|paint|oil|\bflow\b/i, "water"],
  [/included|pair|pieces|set\b|\bcase\b|holder/i, "box"], [/close|adjust|mechanism|automatic|base|fit/i, "gears"], [/strap|handle|grip|stick|install|easy/i, "tools"],
]
export const markIn = (line: string) => SAYS.find(([words]) => words.test(line))?.[1]
/** The drawing beside a link in the bar, by where it leads. */
const LEADS: [RegExp, MarkName][] = [
  [/deliver|shipping|payment|livraison|paiement/i, "truck"], [/promo|offer|sale|deal/i, "tag"], [/service|repair|install/i, "tools"], [/help|faq|question|support|aide/i, "ask"], [/contact/i, "chat"], [/about|propos/i, "building"],
  [/article|blog|guide|news/i, "read"], [/brand/i, "tag"],
]
export const markOfLink = (to: string): MarkName => LEADS.find(([words]) => words.test(to))?.[1] ?? "box"
