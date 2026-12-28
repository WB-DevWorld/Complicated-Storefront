import { type CollectionConfig, type Field, isolateObjectProperty, type PayloadRequest } from "payload"
import { changeIn, guardPublic, idOf, inShopsWith, may, noteDraft, onlyShopWith, refuse, restoring, somewhere } from "./access"
import { freeName } from "./copies"
import { note, notePublic } from "./history"
import { type Area, EDITS, READS } from "./permissions"
import { check, menuLink, remember, textLink } from "./publish"
import { fits } from "./rules"
import { keepsApart, readable } from "./same-shop"
import { pageParts, sizes, unstick } from "./shops"
import { checking, former, prepared, seenInSearch, sharing, starts, until } from "./texts"
import { written } from "./writing"

const KIND = { pages: "page", articles: "article", menus: "menu" } as const
/**
 * What everything a shop has drafts of shares: who may see and change it, and the check before it is
 * public. `area` says which permissions count: `<area>.edit` for a draft, `<area>.publish` for the
 * rest, deleting included. Whoever works on another part may read it, to link to it.
 */
export const ofShop = (slug: keyof typeof KIND, area: Area) => ({
  versions: { maxPerDoc: 0, drafts: true },
  indexes: [{ fields: ["shop", "name"], unique: true }],
  access: { create: ({ req }) => somewhere(req.user, `${area}.edit`), read: inShopsWith("shop", READS), readVersions: inShopsWith("version.shop", READS), update: changeIn("shop", area), delete: inShopsWith("shop", `${area}.publish`, true) },
  hooks: {
    beforeOperation: [noteDraft],
    beforeChange: [async ({ req, data, originalDoc }) => {
      const shop = idOf(originalDoc?.shop) ?? idOf(data.shop)
      if (!shop) refuse("Choose a shop first", 400)
      guardPublic(req, shop, data._status, area)
      if (req.user && !may(req.user, shop, `${area}.edit`)) refuse("You may not change this in this shop")
      if (slug !== "menus") readable(data.body)
      await keepsApart(req, slug, shop, data, originalDoc)
      await remember(req, shop)
      // It never moves to another shop, whoever asks.
      return { ...(slug === "menus" ? data : await prepared(req, slug, shop, data, originalDoc)), shop, changedBy: req.user?.id ?? null }
    }],
    afterChange: [async ({ req, doc }) => { if (!req.context.draftOnly || doc._status === "published") await check(req, idOf(doc.shop)); await notePublic(req, doc, KIND[slug], doc.shop) }],
    beforeDelete: [async ({ req, id }) => { await remember(req, idOf((await req.payload.findByID({ collection: slug, id, depth: 0, req: isolateObjectProperty(req, ["locale", "fallbackLocale"]) })).shop)) }],
    afterDelete: [async ({ req, doc }) => { await check(req, idOf(doc.shop)); await note(req, { shop: doc.shop, what: "deleted", words: `Deleted the ${KIND[slug]} “${doc.name ?? "without a name"}”` }) }],
  },
}) satisfies Partial<CollectionConfig>
const linkTo = (req: PayloadRequest, kind: "pages" | "articles" | "menus", doc: Record<string, unknown>, locale: string | undefined) => (kind === "menus" ? menuLink(req, doc, locale) : textLink(req, kind, doc, locale))
/** The draft as customers would see it, beside the form or in its own tab. */
export const seen = (kind: "pages" | "articles" | "menus") => ({
  preview: (doc: Record<string, unknown>, { locale, req }: { locale: string; req: PayloadRequest }) => linkTo(req, kind, doc, locale),
  livePreview: { url: ({ data, locale, req }: { data: Record<string, unknown>; locale: { code: string }; req: PayloadRequest }) => linkTo(req, kind, data, locale?.code), breakpoints: sizes },
})
export const shopField: Field = { name: "shop", type: "relationship", relationTo: "shops", required: true, index: true, access: { update: restoring }, defaultValue: onlyShopWith(EDITS), admin: { position: "sidebar", allowCreate: false, allowEdit: false, appearance: "select" } }
export const NAME = fits(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Small letters, numbers and single dashes")
export const changedBy: Field = { name: "changedBy", label: "Last changed by", type: "relationship", relationTo: "staff", access: { create: () => false, update: () => false }, admin: { position: "sidebar", readOnly: true } }

/** For a landing page: made of the parts the home page has. */
const parts: Field = { name: "parts", label: "Parts, as on the home page", type: "blocks", maxRows: 20, labels: { singular: "Part", plural: "Parts" }, blocks: pageParts, admin: { initCollapsed: true, description: "For a landing page, such as a campaign or a brand's story: banners, promises, rows of products, texts. They stand below the text above, which may then stay empty." } }

export const Pages: CollectionConfig = {
  slug: "pages",
  ...ofShop("pages", "content"),
  labels: { singular: "Page", plural: "Pages" },
  admin: { ...seen("pages"), useAsTitle: "title", defaultColumns: ["title", "name", "shop", "_status", "updatedAt"], listSearchableFields: ["title", "name"], group: false, hideAPIURL: true, description: "Delivery, returns, about us and so on. When a page is ready, link it in the shop: Words and links, then Links at the bottom of every page." },
  fields: [
    { name: "title", type: "text", required: true, localized: true, maxLength: 120 },
    starts,
    { name: "body", label: "Text", type: "richText", localized: true, editor: written() },
    parts, seenInSearch, sharing, unstick,
    shopField,
    { name: "name", label: "Name in the address", type: "text", required: true, maxLength: 60, hooks: { beforeDuplicate: [freeName("pages", 60)] }, admin: { position: "sidebar", placeholder: "returns", description: "The page's address ends with /pages/ and this name. When you change it later, the old address leads to the new one." }, validate: NAME },
    { name: "description", label: "For search engines, in one sentence", type: "textarea", localized: true, maxLength: 300, admin: { position: "sidebar" } },
    { name: "advice", type: "ui", admin: { position: "sidebar", disableListColumn: true, components: { Field: "/components/advice#PageAdvice" } } },
    { name: "hidden", label: "Keep out of search engines", type: "checkbox", defaultValue: false, admin: { position: "sidebar", description: "Customers can still open the page." } },
    { name: "from", label: "Customers see it from", type: "date", admin: { position: "sidebar", date: { pickerAppearance: "dayAndTime" }, description: "Publish it with a later time, and it stays hidden until then. Empty: at once." } },
    until, ...checking, former("pages"),
    changedBy,
  ],
}
