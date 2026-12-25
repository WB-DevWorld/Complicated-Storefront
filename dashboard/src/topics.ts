import type { CollectionConfig } from "payload"
import { guardPublic, idOf, inMyShops, isOwner, noteDraft, refuse, shopsOf } from "./access"
import { note } from "./history"
import { changedBy, NAME, shopField } from "./pages"
import { plainName } from "./pictures"
import { check, remember } from "./publish"
import { searchTitle } from "./texts"

/** What a shop's articles are about. It has no draft: a change shows at once, so only somebody who may publish makes one. */
export const Topics: CollectionConfig = {
  slug: "topics",
  labels: { singular: "Topic", plural: "Topics" },
  admin: { useAsTitle: "title", defaultColumns: ["title", "name", "shop", "updatedAt"], group: "Words and pictures", hideAPIURL: true, description: "What the articles are about, such as “Painting” or “Choosing a tool”. Each has a page of its own once an article has it. Search engines list that page from two articles on." },
  defaultSort: "title",
  disableDuplicate: true,
  indexes: [{ fields: ["shop", "name"], unique: true }],
  access: { create: ({ req }) => isOwner(req.user) || shopsOf(req.user, true).length > 0, read: inMyShops("shop"), update: inMyShops("shop", true), delete: inMyShops("shop", true) },
  hooks: {
    beforeOperation: [noteDraft],
    beforeChange: [async ({ req, data, originalDoc }) => {
      const shop = idOf(originalDoc?.shop) ?? idOf(data.shop)
      if (!shop) refuse("Choose a shop first", 400)
      guardPublic(req, shop, "published")
      await remember(req, shop)
      return { ...data, shop, changedBy: req.user?.id ?? null }
    }],
    afterChange: [async ({ req, doc, operation }) => { await check(req, idOf(doc.shop)); await note(req, { shop: doc.shop, what: "published", words: `${operation === "create" ? "Added" : "Changed"} the topic “${doc.name}”` }) }],
    beforeDelete: [async ({ req, id }) => { const doc = await req.payload.findByID({ collection: "topics", id, depth: 0, overrideAccess: true, req }); guardPublic(req, idOf(doc.shop), "published"); await remember(req, idOf(doc.shop)) }],
    afterDelete: [async ({ req, doc }) => { await check(req, idOf(doc.shop)); await note(req, { shop: doc.shop, what: "deleted", words: `Deleted the topic “${doc.name}”` }) }],
  },
  fields: [
    { name: "title", type: "text", required: true, localized: true, maxLength: 80 },
    { name: "name", label: "Name in the address", type: "text", maxLength: 60, admin: { placeholder: "painting", description: "Leave it empty to make it from the title. Links to the topic stop working when you change it later." }, validate: NAME, hooks: { beforeValidate: [({ value, data }) => value || (typeof data?.title === "string" && data.title.trim() ? plainName(data.title) : value)] } },
    { name: "description", label: "What it is about, in one or two sentences", type: "textarea", localized: true, maxLength: 300, admin: { description: "Shown at the top of its page, and by search engines." } },
    searchTitle,
    shopField,
    { name: "hidden", label: "Keep out of search engines", type: "checkbox", defaultValue: false, admin: { position: "sidebar" } },
    changedBy,
  ],
}
