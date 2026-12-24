import type { Language } from "@/lib/config"

/** Words that only some designs use. */
const en = {
  byCategory: "New in each category",
  all: "All",
  products: (n: number) => `${n} ${n === 1 ? "product" : "products"}`,
  moreFrom: (brand: string) => `More from ${brand}`,
  help: "Not sure which one you need?",
  helpMore: "Ask us before you buy. We are glad to help.",
  menu: "Menu",
  picks: "Worth a look",
  picksMore: "The newest arrivals from different corners of the shop.",
  pause: "Stop the moving words",
  offers: "Special offers",
  offersMore: "These cost less than before.",
  until: "Until",
  readMore: "Read more",
  best: "Best sellers",
  saving: "You save",
}
const fr: typeof en = {
  byCategory: "Nouveautés par catégorie",
  all: "Tous",
  products: (n) => `${n} ${n < 2 ? "produit" : "produits"}`,
  moreFrom: (brand) => `Plus de produits ${brand}`,
  help: "Vous hésitez entre plusieurs produits ?",
  helpMore: "Demandez-nous conseil avant d’acheter.",
  menu: "Menu",
  picks: "À découvrir",
  picksMore: "Les derniers arrivages de plusieurs rayons.",
  pause: "Arrêter le texte qui défile",
  offers: "Offres spéciales",
  offersMore: "Ces produits coûtent moins cher qu’avant.",
  until: "Jusqu’au",
  readMore: "Lire la suite",
  best: "Meilleures ventes",
  saving: "Vous économisez",
}
const all: Record<Language, typeof en> = { en, fr }
export const designText = (language: Language) => all[language]
