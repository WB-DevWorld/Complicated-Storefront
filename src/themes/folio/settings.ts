import { z } from "zod"

/** What a shop can set about this theme. The dashboard's form is drawn from it (docs/architecture/THEMES.md). */
const settings = z.object({
  names: z.enum(["mouse", "always"]).default("mouse").meta({ title: "Names and prices under the covers", description: "On a computer. Phones and tablets always show them. Choose \"Always\" when a picture alone doesn't say what the product is.", ui: { group: "Rows of products", options: { mouse: "When the mouse is on a cover", always: "Always" } } }),
  articles: z.boolean().default(true).meta({ title: "Show the newest articles above the footer of every page", description: "Not at the checkout. Nothing shows while the shop has no articles.", ui: { group: "Every page" } }),
  open: z.boolean().default(false).meta({ title: "Start with the description open", ui: { group: "Product page" } }),
  delivery: z.boolean().default(false).meta({ title: "Start with the delivery choices open", description: "Closed, one line shows the lowest price.", ui: { group: "Product page" } }),
  filters: z.boolean().default(false).meta({ title: "Start with the filters open", description: "Closed, only their names stand beside the products.", ui: { group: "Lists of products" } }),
  index: z.boolean().default(true).meta({ title: "End a category with an index", description: "Its authors from A to Z, or its brands where nothing has an author. Without the index the brands stand in a row.", ui: { group: "Lists of products" } }),
  share: z.boolean().default(true).meta({ title: "Show links to share a product", ui: { group: "Product page" } }),
})
export default settings
export type FolioSettings = z.output<typeof settings>
