import { expect, it } from "vitest"
import account from "@/text/account"
import again from "@/text/again"
import catalogue from "@/text/catalogue"
import commerce from "@/text/commerce"
import momo from "@/text/momo"
import reviews from "@/text/reviews"

// src/lib/text.ts joins these, and the last one wins without a word.
// So the same name in two of them changes words on a page nobody looked at.
it("has each name for shop words in one area only", () => {
  const areas = Object.entries({ commerce, catalogue, account, reviews, again, momo })
  for (const language of ["en", "fr"] as const) {
    const where = new Map<string, string[]>()
    for (const [area, words] of areas) for (const name of Object.keys(words[language])) where.set(name, [...(where.get(name) ?? []), area])
    expect([...where].filter(([, found]) => found.length > 1).map(([name, found]) => `${name}: ${found.join(", ")}`)).toEqual([])
  }
})
