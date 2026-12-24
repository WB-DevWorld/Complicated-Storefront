import { BoldFeature, FixedToolbarFeature, HeadingFeature, ItalicFeature, lexicalEditor, LinkFeature, OrderedListFeature, ParagraphFeature, UnorderedListFeature } from "@payloadcms/richtext-lexical"
import { type CollectionConfig, isolateObjectProperty } from "payload"
import { changeIn, guardPublic, idOf, inMyShops, isOwner, noteDraft, refuse, restoring, shopsOf } from "./access"
import { check, remember } from "./publish"
import { fits } from "./shops"

export const Pages: CollectionConfig = {
  slug: "pages",
  labels: { singular: "Page", plural: "Pages" },
  admin: { useAsTitle: "name", defaultColumns: ["name", "title", "shop", "_status", "updatedAt"], description: "Delivery, returns, about us and so on. A page is at /pages/ and its name. Add a link to it in the shop's words and links." },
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
      // A page never moves to another shop, whoever asks.
      return { ...data, shop, changedBy: req.user?.id ?? null }
    }],
    afterChange: [async ({ req, doc }) => { if (!req.context.draftOnly || doc._status === "published") await check(req, idOf(doc.shop)) }],
    beforeDelete: [async ({ req, id }) => { await remember(req, idOf((await req.payload.findByID({ collection: "pages", id, depth: 0, req: isolateObjectProperty(req, ["locale", "fallbackLocale"]) })).shop)) }],
    afterDelete: [async ({ req, doc }) => check(req, idOf(doc.shop))],
  },
  fields: [
    { type: "row", fields: [
      { name: "shop", type: "relationship", relationTo: "shops", required: true, index: true, access: { update: restoring } },
      { name: "name", label: "Name in the address", type: "text", required: true, maxLength: 60, admin: { placeholder: "returns" }, validate: fits(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Small letters, numbers and single dashes") },
    ] },
    { name: "title", type: "text", required: true, localized: true, maxLength: 120 },
    { name: "description", label: "For search engines, in one sentence", type: "textarea", localized: true, maxLength: 300 },
    { name: "body", label: "Text", type: "richText", localized: true, required: true,
      editor: lexicalEditor({ features: [ParagraphFeature(), HeadingFeature({ enabledHeadingSizes: ["h2", "h3"] }), BoldFeature(), ItalicFeature(), UnorderedListFeature(), OrderedListFeature(), LinkFeature({ enabledCollections: [] }), FixedToolbarFeature()] }) },
    { name: "changedBy", type: "relationship", relationTo: "staff", access: { create: () => false, update: () => false }, admin: { position: "sidebar", readOnly: true } },
  ],
}
