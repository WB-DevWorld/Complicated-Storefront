import { z } from "zod"

/** What staff may change in the theme "clay". Every field works without being touched. */
export default z.object({
  pictures: z.enum(["staggered", "even"]).default("staggered").meta({ title: "Pictures on a product's page", description: "Staggered: a large picture, then a middle and a small one. Even: all as wide as the column.", ui: { group: "Product page" } }),
  promises: z.boolean().default(true).meta({ title: "Show the shop's promises on every product", description: "The first three from the home page, under the description.", ui: { group: "Product page" } }),
})
