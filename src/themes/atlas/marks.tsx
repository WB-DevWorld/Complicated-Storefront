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
  building: "M5 21V4h10v17M15 9h4v12M3 21h18M8 8h1M11 8h1M8 12h1M11 12h1M8 16h1M11 16h1",
} as const
export type MarkName = keyof typeof paths
export function Mark({ name }: { name: MarkName }) {
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={paths[name]} /></svg>
}
/** The drawing that suits a specification, by its name. */
const SUITS: [RegExp, MarkName][] = [
  [/warrant|guarant|garant/i, "shield"], [/power|watt|volt|amp|battery|puissance|tension|batterie/i, "bolt"], [/colou?r|finish|couleur|finition/i, "colour"],
  [/weight|load|poids|charge/i, "scale"], [/size|length|width|height|diameter|dimension|thickness|taille|longueur|largeur|hauteur|diam|épaisseur/i, "ruler"],
  [/flow|water|volume|capacity|pressure|débit|eau|capacité|pression/i, "drop"], [/pack|quantity|content|emballage|contenu/i, "box"],
]
export const markFor = (name: string): MarkName => SUITS.find(([words]) => words.test(name))?.[1] ?? "gear"
