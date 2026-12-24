import { type CollectionConfig, type Field, isolateObjectProperty, type PayloadRequest } from "payload"
import { changeIn, guardPublic, idOf, inMyShops, isOwner, noteDraft, refuse, restoring, shopsOf } from "./access"
import { freeName } from "./copies"
import { check, remember, textLink } from "./publish"
import { fits, sizes } from "./shops"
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
/** Somebody with one shop doesn't have to choose it. */
export const onlyShop = ({ user }: { user: unknown }) => { const mine = shopsOf(user); return mine.length === 1 ? mine[0] : undefined }
/** The draft as customers would see it, beside the form or in its own tab. */
export const seen = (kind: "pages" | "articles") => ({
  preview: (doc: Record<string, unknown>, { locale, req }: { locale: string; req: PayloadRequest }) => textLink(req, kind, doc, locale),
  livePreview: { url: ({ data, locale, req }: { data: Record<string, unknown>; locale: { code: string }; req: PayloadRequest }) => textLink(req, kind, data, locale?.code), breakpoints: sizes },
})
export const shopField: Field = { name: "shop", type: "relationship", relationTo: "shops", required: true, index: true, access: { update: restoring }, defaultValue: onlyShop, admin: { position: "sidebar", allowCreate: false, allowEdit: false, appearance: "select" } }
export const NAME = fits(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Small letters, numbers and single dashes")
export const changedBy: Field = { name: "changedBy", label: "Last changed by", type: "relationship", relationTo: "staff", access: { create: () => false, update: () => false }, admin: { position: "sidebar", readOnly: true } }

export const Pages: CollectionConfig = {
  slug: "pages",
  ...ofShop("pages"),
  labels: { singular: "Page", plural: "Pages" },
  admin: { ...seen("pages"), useAsTitle: "title", defaultColumns: ["title", "name", "shop", "_status", "updatedAt"], listSearchableFields: ["title", "name"], group: "Words and pictures", hideAPIURL: true, description: "Delivery, returns, about us and so on. When a page is ready, link it in the shop: Words and links, then Links at the bottom of every page." },
  fields: [
    { name: "title", type: "text", required: true, localized: true, maxLength: 120 },
    { name: "body", label: "Text", type: "richText", localized: true, required: true, editor: written() },
    shopField,
    { name: "name", label: "Name in the address", type: "text", required: true, maxLength: 60, hooks: { beforeDuplicate: [freeName("pages", 60)] }, admin: { position: "sidebar", placeholder: "returns", description: "The page's address ends with /pages/ and this name. Links to it stop working when you change it later." }, validate: NAME },
    { name: "description", label: "For search engines, in one sentence", type: "textarea", localized: true, maxLength: 300, admin: { position: "sidebar" } },
    { name: "advice", type: "ui", admin: { position: "sidebar", disableListColumn: true, components: { Field: "/components/advice#PageAdvice" } } },
    { name: "hidden", label: "Keep out of search engines", type: "checkbox", defaultValue: false, admin: { position: "sidebar", description: "Customers can still open the page." } },
    changedBy,
  ],
}
