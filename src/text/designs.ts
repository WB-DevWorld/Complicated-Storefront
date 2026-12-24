import type { Language } from "@/lib/config"

/** Words that only some designs use. */
const en = { byCategory: "New in each category" }
const fr: typeof en = { byCategory: "Nouveautés par catégorie" }
const all: Record<Language, typeof en> = { en, fr }
export const designText = (language: Language) => all[language]
