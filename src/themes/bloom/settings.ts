import { z } from "zod"

/** What a shop can set about this theme. The dashboard's form is drawn from it (docs/architecture/THEMES.md). */
const settings = z.object({
  summary: z.boolean().default(true).meta({ title: "Show a short text under the price", description: "The product's own summary, or the first sentences of its description.", ui: { group: "Product page" } }),
  points: z.boolean().default(true).meta({ title: "Show the key points under the pictures", description: "The product's own points, the first list in its description, or its first specifications.", ui: { group: "Product page" } }),
  scenes: z.boolean().default(true).meta({ title: "Show a wide row of four pictures", description: "Only for products with at least five pictures.", ui: { group: "Product page" } }),
  share: z.boolean().default(true).meta({ title: "Show links to share the product", ui: { group: "Product page" } }),
})
export default settings
export type BloomSettings = z.output<typeof settings>
