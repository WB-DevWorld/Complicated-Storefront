import type { Language } from "@/lib/config"

/** Words only search engines and link previews show. {shop}, {country} and {product} are filled in. */
const en = {
  homeTitle: "{shop} {country}",
  homeDescription: "Shop online at {shop} {country}. See prices, stock, quantity prices and delivery for {country}.",
  productDescription: "{product} at {shop} {country}: price, stock and quantity prices.",
  listDescription: "{product} at {shop} {country}. Compare prices, stock and quantity prices.",
  pageDescription: "{product}: information for customers of {shop} {country}.",
  page: "page",
  home: "Home",
  trail: "You are here",
}
// Written by a machine, like the shop's other French words, and to be checked with them.
const fr: typeof en = {
  homeTitle: "{shop} {country}",
  homeDescription: "Achetez en ligne chez {shop} {country}. Prix, stock, prix par quantité et livraison pour ce pays.",
  productDescription: "{product} chez {shop} {country} : prix, stock et prix par quantité.",
  listDescription: "{product} chez {shop} {country}. Comparez les prix, le stock et les prix par quantité.",
  pageDescription: "{product} : informations pour les clients de {shop} {country}.",
  page: "page",
  home: "Accueil",
  trail: "Vous êtes ici",
}
const all: Record<Language, typeof en> = { en, fr }
export const seoText = (language: Language) => all[language]
export const fill = (words: string, values: Record<string, string>) => words.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "")
