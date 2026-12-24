import type { CollectionConfig } from "payload"
import { idOf } from "./access"
import { freeName } from "./copies"
import { changedBy, NAME, ofShop, seen, shopField } from "./pages"
import { plainName } from "./pictures"
import { written } from "./writing"

export const Articles: CollectionConfig = {
  slug: "articles",
  labels: { singular: "Article", plural: "Articles" },
  ...ofShop("articles"),
  defaultSort: "-date",
  admin: { ...seen("articles"), useAsTitle: "title", group: "Words and pictures", hideAPIURL: true, defaultColumns: ["title", "shop", "date", "_status", "updatedAt"], description: "Guides, advice and news for readers. The shop lists them at /articles, newest first, and shows the newest on the usual home page. Write only what is true: customers and search engines rely on it." },
  fields: [
    { name: "title", type: "text", required: true, localized: true, maxLength: 120 },
    { name: "name", label: "Name in the address", type: "text", maxLength: 60, admin: { placeholder: "how-to-choose-a-pump", description: "Leave it empty to make it from the title. Links to the article stop working when you change it later." }, validate: NAME,
      hooks: { beforeDuplicate: [freeName("articles", 60)], beforeValidate: [({ value, data }) => value || (typeof data?.title === "string" && data.title.trim() ? plainName(data.title) : value)] } },
    { name: "description", label: "Summary, in one or two sentences", type: "textarea", localized: true, maxLength: 300, admin: { description: "Shown under the title in lists, and by search engines. Empty: the first words of the text." } },
    { name: "picture", type: "upload", relationTo: "pictures", filterOptions: ({ data }) => { const shop = idOf(data?.shop); return shop ? { shop: { equals: shop } } : false }, admin: { description: "At the top of the article and on its card. Wide pictures fit best." } },
    { name: "body", label: "Text", type: "richText", localized: true, required: true, editor: written() },
    shopField,
    { name: "date", label: "Customers see it from", type: "date", required: true, index: true, defaultValue: () => new Date().toISOString(), admin: { position: "sidebar", date: { pickerAppearance: "dayAndTime" }, description: "Publish it with a later time, and it stays hidden until then." } },
    { name: "updated", label: "Updated on", type: "date", admin: { position: "sidebar", description: "Set this only when you change what the article says. Readers and search engines see it." } },
    { name: "author", label: "Written by", type: "text", maxLength: 80, admin: { position: "sidebar", description: "A person's name, if you want one shown. Ask them first." } },
    { name: "hidden", label: "Keep out of search engines", type: "checkbox", defaultValue: false, admin: { position: "sidebar" } },
    changedBy,
  ],
}
