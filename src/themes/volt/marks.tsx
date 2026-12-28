/** Small drawings beside the headings and tiles of the specifications. Drawn on the server, so no shop downloads them as a script. */
const DRAWN = {
  power: "M13 3 5 14h6l-1 7 8-11h-6l1-7Z",
  speed: "M4 17a8.500 8.500 0 1 1 16 0M12 15l4-5M12 15h.01",
  size: "M3 8h18v8H3zM7 8v3M11 8v4M15 8v3M19 8v4",
  box: "M4 8l8-4 8 4v8l-8 4-8-4V8ZM4 8l8 4 8-4M12 12v8",
  shield: "M12 3l8 3v6c0 5-3.500 7.500-8 9-4.500-1.500-8-4-8-9V6l8-3ZM8.500 12l2.500 2.500 4.500-5",
  link: "M9 15l6-6M10.500 6.500l1-1a4.500 4.500 0 0 1 7 6.500l-1.500 1.500M13.500 17.500l-1 1a4.500 4.500 0 0 1-7-6.500L7 10.500",
  look: "M12 3.500S6 10 6 14.500a6 6 0 0 0 12 0C18 10 12 3.500 12 3.500Z",
  list: "M4 6h.01M4 12h.01M4 18h.01M8.500 6H20M8.500 12H20M8.500 18H20",
} as const
type Drawn = keyof typeof DRAWN
/** Words in the name of a specification, English and French, and what is drawn for them. The first that fits counts. */
const FITS: [RegExp, Drawn][] = [
  [/box|includ|content|packed|contenu|fourni|emballage/i, "box"],
  [/warrant|guarant|safety|protect|standard|certif|garantie|sécurité|norme/i, "shield"],
  [/speed|torque|performance|pressure|flow|capacity|output|vitesse|couple|pression|débit|capacité/i, "speed"],
  [/power|volt|battery|charg|current|watt|energy|electric|puissance|tension|batterie|courant|énergie|électri/i, "power"],
  [/connect|bluetooth|wi-?fi|\bports?\b|plug|cable|connexion|prise|câble/i, "link"],
  [/size|dimension|length|width|height|depth|weight|thick|diameter|taille|longueur|largeur|hauteur|poids|épaisseur|diamètre/i, "size"],
  [/colou?r|finish|material|couleur|finition|mati[eè]re|matériau/i, "look"],
]
export const markOf = (name: string): Drawn => FITS.find(([words]) => words.test(name))?.[1] ?? "list"
export const Mark = ({ name }: { name: Drawn }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={DRAWN[name]} /></svg>
