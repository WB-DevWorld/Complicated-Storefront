import type { Language } from "@/lib/config"

const en = { sku: "SKU", overview: "Overview", glance: "At a glance", allSpecs: "All specifications", features: "Key features", needs: "Goes well with this", model: "Model", ends: "Offer ends", uses: "Suitable for", questions: "Questions and answers", higher: "Up to", aboutList: "About this list", every: "All", payments: "Ways to pay", products: (n: number) => `${n} ${n === 1 ? "product" : "products"}` }
const fr: typeof en = { sku: "Réf.", overview: "Aperçu", glance: "En bref", allSpecs: "Toutes les caractéristiques", features: "Points forts", needs: "Va bien avec", model: "Modèle", ends: "Fin de l’offre", uses: "Convient pour", questions: "Questions et réponses", higher: "Retour à", aboutList: "À propos de cette liste", every: "Tout", payments: "Moyens de paiement", products: (n: number) => `${n} ${n === 1 ? "produit" : "produits"}` }
const all: Record<Language, typeof en> = { en, fr }
export const voltText = (language: Language) => all[language]
