import type { Language } from "@/lib/config"

const en = { information: "Information", links: "Links", others: "More", articles: "Articles", more: "More articles", none: "No articles yet.", by: "By", updated: "Updated", topics: "Topics", next: "Read next", products: "Products in this article", about: "Read about it" }
const fr: typeof en = { information: "Informations", links: "Liens", others: "Plus", articles: "Articles", more: "Autres articles", none: "Pas encore d’articles.", by: "Par", updated: "Mis à jour le", topics: "Thèmes", next: "À lire ensuite", products: "Produits de cet article", about: "À lire à ce sujet" }
const all: Record<Language, typeof en> = { en, fr }
export const contentText = (language: Language) => all[language]
