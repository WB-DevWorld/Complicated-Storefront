import type { Language } from "@/lib/config"

const en = { information: "Information" }
const fr: typeof en = { information: "Informations" }
const all: Record<Language, typeof en> = { en, fr }
export const contentText = (language: Language) => all[language]
