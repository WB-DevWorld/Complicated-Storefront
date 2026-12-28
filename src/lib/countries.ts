import { countries } from "countries-list"
import type { Language, Storefront } from "./config"

const data = new Map(Object.entries(countries).map(([code, c]) => [code.toLowerCase(), c]))

export const isCountry = (code: string) => data.has(code)

export function countryOpen(s: Storefront, code: string) {
  return isCountry(code) && !s.excludedCountries.includes(code)
}

/** The country a shop opens in without a question: the only one where people can check out. */
export const onlyCountry = (s: Storefront) => (s.checkoutCountries.length === 1 && countryOpen(s, s.checkoutCountries[0]!) ? s.checkoutCountries[0] : undefined)
/** The list of every country. A shop that opens straight in one has it at an address of its own. */
export const listOfCountries = (s: Storefront) => (onlyCountry(s) ? `${s.publicPath}/countries` : s.publicPath || "/")

/** The languages a country's version has, its main one first. */
export function languagesFor(s: Storefront, code: string): Language[] {
  const chosen = s.countryLanguages[code]
  if (chosen) return chosen
  const spoken = (data.get(code)?.languages ?? []) as string[]
  const both = s.languages.filter((l) => spoken.includes(l)).sort((a, b) => spoken.indexOf(a) - spoken.indexOf(b))
  return both.includes(s.defaultLanguage) ? both : [...both, s.defaultLanguage]
}

export function countryName(code: string, language: string) {
  return new Intl.DisplayNames([language], { type: "region" }).of(code.toUpperCase()) ?? code.toUpperCase()
}

/** The currency people in a country use most, for local estimates. */
export function localCurrency(code: string): string | undefined {
  return data.get(code)?.currency[0]
}

export function openCountries(s: Storefront, language: string) {
  return [...data.keys()]
    .filter((c) => countryOpen(s, c))
    .map((code) => ({ code, name: countryName(code, language) }))
    .sort((a, b) => a.name.localeCompare(b.name, language))
}
