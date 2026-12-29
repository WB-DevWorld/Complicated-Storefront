import account from "@/text/account"
import allStores from "@/text/all-stores"
import again from "@/text/again"
import buyer from "@/text/buyer"
import catalogue from "@/text/catalogue"
import commerce from "@/text/commerce"
import help from "@/text/help"
import joining from "@/text/joining"
import momo from "@/text/momo"
import orderParts from "@/text/order-parts"
import quote from "@/text/quote"
import reviews from "@/text/reviews"
import sellers from "@/text/sellers"
import wanted from "@/text/wanted"
import type { Language, Storefront } from "./config"

// Each area keeps its own words, so two people can add some at the same time.
const all = {
  en: { ...commerce.en, ...catalogue.en, ...account.en, ...reviews.en, ...again.en, ...help.en, ...momo.en, ...quote.en, ...buyer.en, ...wanted.en, ...allStores.en, ...sellers.en, ...orderParts.en, ...joining.en },
  fr: { ...commerce.fr, ...catalogue.fr, ...account.fr, ...reviews.fr, ...again.fr, ...help.fr, ...momo.fr, ...quote.fr, ...buyer.fr, ...wanted.fr, ...allStores.fr, ...sellers.fr, ...orderParts.fr, ...joining.fr },
} satisfies Record<Language, unknown>
type Text = { [K in keyof typeof all.en]: string }
/** The same English words for a shop that says cart and wishlist. */
const cart = {
  ...(Object.fromEntries(Object.entries(all.en).map(([key, words]) => [key, words.replaceAll("basket", "cart").replaceAll("Basket", "Cart")])) as Text),
  add: "Add to Cart", buyNow: "Buy Now", save: "Add to Wishlist", saved: "Wishlist", savedNow: "On your wishlist, on this device.", seeSaved: "See your wishlist",
  savedNone: "Your wishlist is empty. Press the heart on a product to find it here again.",
}
export const text = (language: Language, words: Storefront["brand"]["words"] = "basket"): Text => (language === "en" && words === "cart" ? cart : all[language])
export function errorText(t: Text, code: string | undefined) {
  const key = `e_${code}`
  return key in t ? t[key as keyof Text] : undefined
}
