import type { Language } from "@/lib/config"

const en = { sku: "SKU", overview: "Overview", glance: "At a glance", allSpecs: "All specifications", features: "Key features", needs: "Goes well with this", model: "Model", ends: "Offer ends", uses: "Suitable for", questions: "Questions and answers" }
const fr: typeof en = { sku: "Réf.", overview: "Aperçu", glance: "En bref", allSpecs: "Toutes les caractéristiques", features: "Points forts", needs: "Va bien avec", model: "Modèle", ends: "Fin de l’offre", uses: "Convient pour", questions: "Questions et réponses" }
const all: Record<Language, typeof en> = { en, fr }
export const voltText = (language: Language) => all[language]
