import type { Language } from "@/lib/config"

const en = { sku: "SKU", glance: "At a glance", allSpecs: "All specifications", features: "Key features", needs: "Goes well with this", model: "Model", ends: "Offer ends" }
const fr: typeof en = { sku: "Réf.", glance: "En bref", allSpecs: "Toutes les caractéristiques", features: "Points forts", needs: "Va bien avec", model: "Modèle", ends: "Fin de l’offre" }
const all: Record<Language, typeof en> = { en, fr }
export const voltText = (language: Language) => all[language]
