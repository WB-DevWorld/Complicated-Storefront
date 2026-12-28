import { expect, it } from "vitest"
import type { Storefront } from "@/lib/config"
import { listOfCountries, onlyCountry } from "@/lib/countries"

const shop = (checkoutCountries: string[], more = {}) => ({ publicPath: "/shop", checkoutCountries, excludedCountries: [], ...more }) as unknown as Storefront

it("opens in one country only where that is the only one to buy in", () => {
  expect(onlyCountry(shop(["gh"]))).toBe("gh"); expect(listOfCountries(shop(["gh"]))).toBe("/shop/countries")
  for (const some of [[], ["gh", "us"]]) { expect(onlyCountry(shop(some, { priceCountry: "us" }))).toBeUndefined(); expect(listOfCountries(shop(some))).toBe("/shop") }
  expect(listOfCountries(shop([], { publicPath: "" }))).toBe("/")
})
