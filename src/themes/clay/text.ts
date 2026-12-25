import type { Language } from "@/lib/config"

/** Words only this theme uses. The rest come from the shop's own (src/text). */
const en = {
  features: "What makes it good",
  model: "Model",
  uses: "Made for",
  questions: "Questions and answers",
  offerEnds: "This price ends on",
  together: "Goes well with it",
  forItems: (n: number) => (n === 1 ? "for 1 item" : `for ${n} items`),
  addAll: "Add to basket together",
  read: "Continue reading",
}
const fr: typeof en = {
  features: "Ses atouts",
  model: "Modèle",
  uses: "Conçu pour",
  questions: "Questions et réponses",
  offerEnds: "Ce prix prend fin le",
  together: "Se marie bien avec",
  forItems: (n) => (n === 1 ? "pour 1 article" : `pour ${n} articles`),
  addAll: "Ajouter ensemble au panier",
  read: "Lire la suite",
}
const all: Record<Language, typeof en> = { en, fr }
export const clayText = (language: Language) => all[language]
