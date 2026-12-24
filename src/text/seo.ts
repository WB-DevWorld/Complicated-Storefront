import type { Language } from "@/lib/config"

/** Words only search engines and link previews show. {shop}, {country} and {product} are filled in. */
const en = {
  homeTitle: "{shop} {country}",
  homeDescription: "Shop online at {shop} {country}. See prices, stock, quantity prices and delivery for {country}.",
  productDescription: "{product} at {shop} {country}: price, stock and quantity prices.",
  listDescription: "{product} at {shop} {country}. Compare prices, stock and quantity prices.",
  pageDescription: "{product}: information for customers of {shop} {country}.",
  articlesDescription: "Guides, advice and news from {shop} {country}.",
  productTitle: "{product}: price in {country}",
  listTitle: "{product} prices in {country}",
  listPriced: "{count} products from {from} to {to}.",
  listOnePrice: "{count} products at {from}.",
  listStock: "{stock} in stock now.",
  listBrands: "Brands: {brands}.",
  brands: "Brands",
  byBrand: "{product} by brand",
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
  articlesDescription: "Guides, conseils et actualités de {shop} {country}.",
  productTitle: "{product} : prix, {country}",
  listTitle: "{product} : prix, {country}",
  listPriced: "{count} produits de {from} à {to}.",
  listOnePrice: "{count} produits à {from}.",
  listStock: "{stock} en stock.",
  listBrands: "Marques : {brands}.",
  brands: "Marques",
  byBrand: "{product} par marque",
  page: "page",
  home: "Accueil",
  trail: "Vous êtes ici",
}
const all: Record<Language, typeof en> = { en, fr }
export const seoText = (language: Language) => all[language]
export const fill = (words: string, values: Record<string, string>) => words.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "")
