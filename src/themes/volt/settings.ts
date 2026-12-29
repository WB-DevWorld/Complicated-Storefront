import { z } from "zod"

/** What a shop can set about this theme. The dashboard's form is drawn from it (docs/architecture/THEMES.md). */
const settings = z.object({
  delivery: z.enum(["top", "bottom"]).default("top").meta({ title: "Where the delivery choices stand", description: "On a phone and a tablet they always come after the price.", ui: { group: "Product page", options: { top: "Above the price", bottom: "Under the buttons" } } }),
  glance: z.number().int().min(0).max(8).default(6).meta({ title: "Specifications shown under the pictures", description: "0 shows none there. All of them stand further down in any case.", ui: { group: "Product page" } }),
  beside: z.boolean().default(true).meta({ title: "Show the second picture beside the description", ui: { group: "Product page" } }),
  pick: z.boolean().default(true).meta({ title: "Offer the main specification above the products", description: "Such as the voltage, to choose in one tap. Where products are of many kinds it is the brand.", ui: { group: "Lists of products" } }),
})
export default settings
export type VoltSettings = z.output<typeof settings>
