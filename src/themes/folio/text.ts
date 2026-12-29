import type { Language } from "@/lib/config"

/** Words only this theme uses. The rest come from the shop's own (src/text). */
const en = {
  more: "Additional information",
  points: "Good to know",
  goesWith: "Goes well with it",
  questions: "Questions and answers",
  model: "Model",
  suits: "Good for",
  share: "Share",
  byEmail: "Email",
  offerEnds: "This price ends on",
  per: "for one",
  starsRow: (stars: number, count: number) => `${stars} out of 5 stars: ${count}`,
  moreBy: (name: string) => `More by ${name}`,
  moreFrom: (name: string) => `More from ${name}`,
  about: (name: string) => `About ${name}`,
  authors: "Index of authors",
  pageOf: (page: number, last: number) => `Page ${page} of ${last}`,
  pieces: (n: number) => (n === 1 ? "1 item" : `${n} items`),
  unwritten: "This page is still blank. Browse the shelves, or go back to what you saved.",
}
const fr: typeof en = {
  more: "Informations complémentaires",
  points: "Bon à savoir",
  goesWith: "Va bien avec",
  questions: "Questions et réponses",
  model: "Modèle",
  suits: "Convient pour",
  share: "Partager",
  byEmail: "E-mail",
  offerEnds: "Ce prix prend fin le",
  per: "l’unité :",
  starsRow: (stars, count) => `${stars} étoiles sur 5 : ${count}`,
  moreBy: (name) => `Du même auteur : ${name}`,
  moreFrom: (name) => `Plus de produits ${name}`,
  about: (name) => `À propos de ${name}`,
  authors: "Index des auteurs",
  pageOf: (page, last) => `Page ${page} sur ${last}`,
  pieces: (n) => (n === 1 ? "1 article" : `${n} articles`),
  unwritten: "Cette page est encore blanche. Parcourez les rayons, ou retrouvez vos favoris.",
}
const all: Record<Language, typeof en> = { en, fr }
export const folioText = (language: Language) => all[language]
