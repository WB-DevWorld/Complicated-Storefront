import type { Language } from "@/lib/config"

/** Words only this theme uses. The rest come from the shop's own (src/text). */
const en = { points: "Key points", model: "Model", suits: "Made for", questions: "Questions and answers", need: "Goes with it", offerEnds: "Offer ends", per: "per", share: "Share", email: "Email" }
// Written by a machine. A French speaker checks it before a French-speaking country can pay.
const fr: typeof en = { points: "Points forts", model: "Modèle", suits: "Convient pour", questions: "Questions et réponses", need: "Va bien avec", offerEnds: "Offre valable jusqu’au", per: "par", share: "Partager", email: "E-mail" }
const all: Record<Language, typeof en> = { en, fr }
export const bloomText = (language: Language) => all[language]
