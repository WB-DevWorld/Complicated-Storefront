import { randomInt } from "node:crypto"
import type { CollectionConfig, Payload } from "payload"
import { REFERRAL_CODE } from "@/settings/referrals"
import { idOf, inShopsWith, isOwner, may, onlyShopWith, refuse, shopsWith, somewhere } from "./access"
import { note } from "./history"
import { changedBy } from "./pages"
import { partnersElsewhere } from "./partners"

/**
 * Each shop's partners, and the code that each puts in links to the shop. Which orders a code brought
 * is asked from Medusa (src/orders.ts), and shown under Referral partners. With BACKEND_PARTS=partners the back end
 * keeps them instead (src/partners.ts). What a partner earns is not
 * here, nor worked out here: docs/architecture/REFERRALS.md.
 */
const LENGTH = 8, LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789" // without I, O, 0 and 1, which people mix up
const newCode = () => Array.from({ length: LENGTH }, () => LETTERS[randomInt(LETTERS.length)]).join("")
const day = (x: unknown) => (typeof x === "string" && x ? x.slice(0, 10) : null)

/** Two lists would each hold half. While the back end keeps them, this one is empty, or stays as it was when it was moved. */
const onlyThere = async (payload: Payload) => { if (await partnersElsewhere(payload)) refuse("Referral partners are added and changed on their own page, under Referral partners.", 409) }

export const Referrers: CollectionConfig = {
  slug: "referrers",
  labels: { singular: "Referral partner", plural: "Referral partners" },
  admin: { useAsTitle: "code", defaultColumns: ["code", "name", "shop", "until", "updatedAt"], group: false, hideAPIURL: true, disableCopyToLocale: true,
    description: "Somebody who sends customers to the shop with a link of their own. The orders that a code brought stand under Referral partners. This list promises nobody a reward: what a partner earns is agreed and paid outside this dashboard." },
  disableDuplicate: true,
  disableBulkEdit: true,
  indexes: [{ fields: ["shop", "code"], unique: true }],
  access: {
    create: ({ req }) => somewhere(req.user, "referrals.manage"),
    read: inShopsWith("shop", "referrals.manage"),
    update: inShopsWith("shop", "referrals.manage", true),
    delete: inShopsWith("shop", "referrals.manage", true),
  },
  hooks: {
    beforeChange: [async ({ req, data, originalDoc, operation }) => {
      await onlyThere(req.payload)
      // Neither moves nor changes: orders carry the code already.
      const shop = idOf(originalDoc?.shop) ?? idOf(data.shop)
      if (!shop) refuse("Choose a shop first", 400)
      if (req.user && !may(req.user, shop, "referrals.manage")) refuse("You may not change the referral partners of this shop. Ask its owner.")
      const code = operation === "create" ? data.code || newCode() : originalDoc!.code
      if (operation === "create" && (await req.payload.count({ collection: "referrers", where: { shop: { equals: shop }, code: { equals: code } }, overrideAccess: true, req })).totalDocs) refuse("Another partner of this shop has this code. Choose another, or leave it empty.", 409)
      return { ...data, shop, code, changedBy: req.user?.id ?? null }
    }],
    beforeDelete: [({ req }) => onlyThere(req.payload)],
    // The history names the code, and never the person: a line there can't be taken out again.
    afterChange: [async ({ req, doc, previousDoc, operation }) => {
      const until = day(doc.until), words = operation === "create" ? `Made the referral code ${doc.code}` : until === day(previousDoc.until) ? `Changed the partner with the referral code ${doc.code}` : until ? `Set ${until} as the last day of the referral code ${doc.code}` : `Took the last day off the referral code ${doc.code}`
      await note(req, { shop: doc.shop, what: "referrals", words })
    }],
    afterDelete: [async ({ req, doc }) => note(req, { shop: doc.shop, what: "referrals", words: `Deleted the referral code ${doc.code}` })],
  },
  fields: [
    { name: "shop", type: "relationship", relationTo: "shops", required: true, index: true, access: { update: () => false }, defaultValue: onlyShopWith("referrals.manage"),
      filterOptions: ({ user }) => isOwner(user) || { id: { in: shopsWith(user, "referrals.manage", true) } }, admin: { allowCreate: false, allowEdit: false, appearance: "select" } },
    { name: "code", type: "text", maxLength: 8, access: { update: () => false }, hooks: { beforeValidate: [({ value }) => (typeof value === "string" ? value.trim().toUpperCase() : value)] },
      validate: (v: unknown) => !v || (typeof v === "string" && REFERRAL_CODE.test(v)) || "4 to 8 letters and digits, without spaces", admin: { placeholder: "KOFI2345", description: "4 to 8 letters and digits. Empty: one is made. It can't be changed later, because orders carry it." } },
    { name: "name", label: "Partner's name", type: "text", required: true, maxLength: 120 },
    { name: "email", label: "Partner's email", type: "email", admin: { description: "Orders with this email are shown apart and don't count, so that nobody is rewarded for buying from themselves." } },
    { name: "until", label: "Last day it counts", type: "date", admin: { date: { pickerAppearance: "dayOnly", displayFormat: "d MMM yyyy" }, description: "To stop a partner, choose a day. Orders after it don't count, and earlier ones stay. Better than deleting, which also takes the earlier orders off the list." } },
    { name: "note", label: "Note for staff", type: "textarea", maxLength: 1000 },
    changedBy,
  ],
}
