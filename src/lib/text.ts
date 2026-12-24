import account from "@/text/account"
import catalogue from "@/text/catalogue"
import commerce from "@/text/commerce"
import reviews from "@/text/reviews"
import type { Language } from "./config"

// Each area keeps its own words, so two people can add some at the same time.
const all = {
  en: { ...commerce.en, ...catalogue.en, ...account.en, ...reviews.en },
  fr: { ...commerce.fr, ...catalogue.fr, ...account.fr, ...reviews.fr },
} satisfies Record<Language, unknown>
type Text = { [K in keyof typeof all.en]: string }
export const text = (language: Language): Text => all[language]
export function errorText(t: Text, code: string | undefined) {
  const key = `e_${code}`
  return key in t ? t[key as keyof Text] : undefined
}
