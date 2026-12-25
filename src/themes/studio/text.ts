import type { Language } from "@/lib/config"

/** Words only this theme uses. The rest come from the shop's own (src/text). */
const en = {
  details: "Product details", brand: "Brand", category: "Category", model: "Model", uses: "Made for", features: "Good to know",
  lower: "Lower price", instead: (was: string) => `Now instead of ${was}.`, until: "Until", more: "Cheaper when you take more", from: (n: number, price: string, less: string) => `From ${n}: ${price} each, ${less} less.`,
  sending: "Delivery and returns", questions: "Questions and answers", need: "Goes with it",
  about: "About the brand", also: (brand: string) => `Also from ${brand}`,
  stars: (n: number) => (n === 1 ? "1 star" : `${n} stars`), share: "Share", email: "Email", per: "per",
}
// Written by a machine. A French speaker checks it before a French-speaking country can pay.
const fr: typeof en = {
  details: "Détails du produit", brand: "Marque", category: "Catégorie", model: "Modèle", uses: "Convient pour", features: "Bon à savoir",
  lower: "Prix en baisse", instead: (was) => `Maintenant, au lieu de ${was}.`, until: "Jusqu’au", more: "Moins cher par quantité", from: (n, price, less) => `Dès ${n} : ${price} pièce, soit ${less} de moins.`,
  sending: "Livraison et retours", questions: "Questions et réponses", need: "Va bien avec",
  about: "À propos de la marque", also: (brand) => `Aussi de ${brand}`,
  stars: (n) => (n === 1 ? "1 étoile" : `${n} étoiles`), share: "Partager", email: "E-mail", per: "par",
}
const all: Record<Language, typeof en> = { en, fr }
export const studioText = (language: Language) => all[language]
