import { type CollectionConfig, type Field, isolateObjectProperty } from "payload"
import { changeIn, guardPublic, idOf, inMyShops, isOwner, noteDraft, refuse, restoring, shopsOf } from "./access"
import { check, remember } from "./publish"
import { fits } from "./shops"
import { written } from "./writing"

/** What every kind of text of a shop shares: its drafts, who may see and change it, and the check before it is public. */
export const ofShop = (slug: "pages" | "articles") => ({
  versions: { maxPerDoc: 0, drafts: true },
  indexes: [{ fields: ["shop", "name"], unique: true }],
  access: { create: ({ req }) => isOwner(req.user) || shopsOf(req.user).length > 0, read: inMyShops("shop"), readVersions: inMyShops("version.shop"), update: changeIn("shop"), delete: inMyShops("shop", true) },
  hooks: {
    beforeOperation: [noteDraft],
    beforeChange: [async ({ req, data, originalDoc }) => {
      const shop = idOf(originalDoc?.shop) ?? idOf(data.shop)
      if (!shop) refuse("Choose a shop first", 400)
      if (req.user && !isOwner(req.user) && !shopsOf(req.user).includes(shop!)) refuse("This shop is not one of yours")
      guardPublic(req, shop, data._status)
      await remember(req, shop)
      // It never moves to another shop, whoever asks.
      return { ...data, shop, changedBy: req.user?.id ?? null }
    }],
    afterChange: [async ({ req, doc }) => { if (!req.context.draftOnly || doc._status === "published") await check(req, idOf(doc.shop)) }],
    beforeDelete: [async ({ req, id }) => { await remember(req, idOf((await req.payload.findByID({ collection: slug, id, depth: 0, req: isolateObjectProperty(req, ["locale", "fallbackLocale"]) })).shop)) }],
    afterDelete: [async ({ req, doc }) => check(req, idOf(doc.shop))],
  },
}) satisfies Partial<CollectionConfig>
export const shopField: Field = { name: "shop", type: "relationship", relationTo: "shops", required: true, index: true, access: { update: restoring } }
export const NAME = fits(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Small letters, numbers and single dashes")
export const changedBy: Field = { name: "changedBy", type: "relationship", relationTo: "staff", access: { create: () => false, update: () => false }, admin: { position: "sidebar", readOnly: true } }

export const Pages: CollectionConfig = {
  slug: "pages",
  ...ofShop("pages"),
  labels: { singular: "Page", plural: "Pages" },
  admin: { useAsTitle: "name", defaultColumns: ["name", "title", "shop", "_status", "updatedAt"], description: "Delivery, returns, about us and so on. A page is at /pages/ and its name. Add a link to it in the shop's words and links." },
  fields: [
    { type: "row", fields: [
      shopField,
      { name: "name", label: "Name in the address", type: "text", required: true, maxLength: 60, admin: { placeholder: "returns" }, validate: NAME },
    ] },
    { name: "title", type: "text", required: true, localized: true, maxLength: 120 },
    { name: "description", label: "For search engines, in one sentence", type: "textarea", localized: true, maxLength: 300 },
    { name: "advice", type: "ui", admin: { components: { Field: "/components/advice#PageAdvice" } } },
    { name: "hidden", label: "Keep out of search engines", type: "checkbox", defaultValue: false, admin: { description: "Customers can still open the page." } },
    { name: "body", label: "Text", type: "richText", localized: true, required: true, editor: written() },
    changedBy,
  ],
}
