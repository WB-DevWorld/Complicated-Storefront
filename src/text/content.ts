import type { Language } from "@/lib/config"

const en = { information: "Information", links: "Links", others: "More", articles: "Articles", more: "More articles", none: "No articles yet.", by: "By", updated: "Updated", topics: "Topics", next: "Read next", products: "Products in this article", about: "Read about it", inside: "In this article", inPage: "On this page", short: "In short", tip: "Good to know", care: "Take care", sources: "Sources", read: "min read", found: "Articles and pages", share: "Share", email: "Email" }
const fr: typeof en = { information: "Informations", links: "Liens", others: "Plus", articles: "Articles", more: "Autres articles", none: "Pas encore d’articles.", by: "Par", updated: "Mis à jour le", topics: "Thèmes", next: "À lire ensuite", products: "Produits de cet article", about: "À lire à ce sujet", inside: "Dans cet article", inPage: "Sur cette page", short: "En bref", tip: "Bon à savoir", care: "Attention", sources: "Sources", read: "min de lecture", found: "Articles et pages", share: "Partager", email: "E-mail" }
const all: Record<Language, typeof en> = { en, fr }
export const contentText = (language: Language) => all[language]
