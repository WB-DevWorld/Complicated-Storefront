import { z } from "zod"

/** What a shop can set about this theme. The dashboard's form is drawn from it (docs/architecture/THEMES.md). */
const settings = z.object({
  glance: z.boolean().default(true).meta({ title: "Show the first four specifications as drawings under the picture", ui: { group: "Product page" } }),
  need: z.boolean().default(true).meta({ title: "Show \"You may also need\" beside the specifications", ui: { group: "Product page" } }),
  specs: z.number().int().min(4).max(16).default(8).meta({ title: "Specifications shown before \"See all\"", ui: { group: "Product page" } }),
})
export default settings
export type AtlasSettings = z.output<typeof settings>
