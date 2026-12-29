import { z } from "zod"

/** What a shop can set about this theme. The dashboard's form is drawn from it (docs/architecture/THEMES.md). */
const settings = z.object({
  offer: z.boolean().default(true).meta({ title: "Point out a lower price in a box of its own", description: "A sale, or a lower price for more pieces. Nothing shows when the product has neither.", ui: { group: "Product page" } }),
  delivery: z.enum(["open", "folded"]).default("open").meta({ title: "Delivery and its prices", ui: { group: "Product page", options: { open: "In sight", folded: "Folded under a heading" } } }),
  brand: z.boolean().default(true).meta({ title: "Tell about the product's brand", description: "Its picture, what you say of it, and other things from it. Only for brands with at least two products.", ui: { group: "Product page" } }),
  share: z.boolean().default(true).meta({ title: "Show links to share the product", ui: { group: "Product page" } }),
  row: z.enum(["3", "4"]).default("3").meta({ title: "Products in a row on a wide screen", description: "A shopper can choose another number, and their browser remembers it.", ui: { group: "Lists of products", options: { 3: "Three large ones", 4: "Four smaller ones" } } }),
  rooms: z.boolean().default(true).meta({ title: "Show what is under a category as pictures", description: "Your own picture of it, or one of its products. Without this they are words.", ui: { group: "Lists of products" } }),
})
export default settings
export type StudioSettings = z.output<typeof settings>
