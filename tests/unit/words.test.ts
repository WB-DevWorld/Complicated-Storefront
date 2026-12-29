import { expect, it } from "vitest"
import { text } from "@/lib/text"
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

// src/lib/text.ts joins these, and the last one wins without a word.
// So the same name in two of them changes words on a page nobody looked at.
it("has each name for shop words in one area only", () => {
  const areas = Object.entries({ commerce, catalogue, account, reviews, again, help, momo, quote, buyer, wanted, allStores, sellers, orderParts, joining })
  for (const language of ["en", "fr"] as const) {
    const where = new Map<string, string[]>()
    for (const [area, words] of areas) for (const name of Object.keys(words[language])) where.set(name, [...(where.get(name) ?? []), area])
    // An area that is new in src/lib/text.ts belongs in the list above too.
    expect(Object.keys(text(language)).filter((name) => !where.has(name))).toEqual([])
    expect([...where].filter(([, found]) => found.length > 1).map(([name, found]) => `${name}: ${found.join(", ")}`)).toEqual([])
  }
})
