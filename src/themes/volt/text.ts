import type { Language } from "@/lib/config"

const en = { sku: "SKU", glance: "At a glance", allSpecs: "All specifications" }
const fr: typeof en = { sku: "Réf.", glance: "En bref", allSpecs: "Toutes les caractéristiques" }
const all: Record<Language, typeof en> = { en, fr }
export const voltText = (language: Language) => all[language]
