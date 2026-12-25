import type { CollectionConfig, Field } from "payload"
import { idOf, inShopsWith, isOwner, may, onlyShopWith, ownerOnly, refuse, shopsWith, somewhere } from "./access"
import { note } from "./history"
import { changedBy } from "./pages"
import { READS } from "./permissions"
import { accessRecord } from "./record"

/**
 * Each shop's own rules for customers of the other shops: whether they can find it, come in with the
 * sign-in they have, and what they may do. One line for each shop, and only people of that shop change
 * it. A shop without a line has no rules here, and what its server's own file says holds.
 * How the shop keeps to them: docs/architecture/CUSTOMERS-ACROSS-SHOPS.md.
 */
const tick = (name: string, label: string, on: boolean, description: string): Field => ({ name, label, type: "checkbox", defaultValue: on, admin: { description } })
const say = (on: boolean) => (on ? "yes" : "no")

const inWords = (r: ReturnType<typeof accessRecord>) => `found by other shops: ${say(r.found)}; shows other shops: ${say(r.showsOthers)}; shared sign-in: ${say(r.sharedSignIn)}; customers of other shops may join: ${say(r.visitors.join)}, order: ${say(r.visitors.buy)}, review: ${say(r.visitors.review)}, ask for trade prices: ${say(r.visitors.trade)}`

export const Visiting: CollectionConfig = {
  slug: "shop-access",
  labels: { singular: "Rules for customers of other shops", plural: "Customers of other shops" },
  admin: { useAsTitle: "title", defaultColumns: ["shop", "found", "showsOthers", "sharedSignIn", "updatedAt"], group: false, hideAPIURL: true, disableCopyToLocale: true,
    description: "Customers have one account for every shop here. That only says who they are. Each shop decides whether customers of the others may come in, and what they may do. What you save counts within about 15 seconds." },
  disableDuplicate: true,
  disableBulkEdit: true,
  access: {
    create: ({ req }) => somewhere(req.user, "access.manage"),
    read: inShopsWith("shop", READS),
    update: inShopsWith("shop", "access.manage", true),
    // Without a line the shop has no rules at all, and everybody who signs in is its customer.
    delete: ownerOnly,
  },
  hooks: {
    beforeChange: [async ({ req, data, originalDoc, operation }) => {
      // It never moves to another shop, whoever asks.
      const shop = idOf(originalDoc?.shop) ?? idOf(data.shop)
      if (!shop) refuse("Choose a shop first", 400)
      if (req.user && !may(req.user, shop, "access.manage")) refuse("You may not change these rules in this shop. Ask its owner.")
      if (operation === "create" && (await req.payload.count({ collection: "shop-access", where: { shop: { equals: shop } }, overrideAccess: true, req })).totalDocs) refuse("This shop has its rules already. Open them to change them.", 409)
      return { ...data, shop, changedBy: req.user?.id ?? null }
    }],
    afterChange: [async ({ req, doc, previousDoc, operation }) => {
      const now = inWords(accessRecord(doc))
      if (operation === "create" || now !== inWords(accessRecord(previousDoc))) await note(req, { shop: doc.shop, what: "access", words: `Set the rules for customers of other shops. ${now[0]!.toUpperCase()}${now.slice(1)}` })
    }],
    afterDelete: [async ({ req, doc }) => note(req, { shop: doc.shop, what: "access", words: "Removed the rules for customers of other shops" })],
  },
  fields: [
    { name: "title", label: "Shop", type: "text", virtual: "shop.name", admin: { hidden: true } },
    { name: "shop", type: "relationship", relationTo: "shops", required: true, unique: true, index: true, access: { update: () => false }, defaultValue: onlyShopWith("access.manage"),
      filterOptions: ({ user }) => /* Nobody: the first start copies a server's file (src/seed.ts). */ !user || isOwner(user) || { id: { in: shopsWith(user, "access.manage", true) } }, admin: { allowCreate: false, allowEdit: false, appearance: "select" } },
    tick("found", "Customers of other shops can find this one", false, "Other shops may then name it on their page of shops."),
    tick("showsOthers", "Show other shops to our customers", false, "Adds a page with the shops that want to be found, and a link to it at the bottom of every page."),
    tick("sharedSignIn", "Take a sign-in from another shop", false, "Somebody who signed in at another shop here comes in without typing a password again. Unticked, everybody who is new signs in at your shop once. Your own customers keep their account either way."),
    { name: "visitors", label: "What they may do", type: "group", admin: { condition: (d) => d.sharedSignIn === true, description: "For somebody who came in with a sign-in from another shop. Whoever signs in at your shop itself is your own customer, and these don't count for them. Everybody can look around, and order as a guest." }, fields: [
      tick("join", "Use their account here", true, "They are asked first, and only then does your shop know them. Unticked, they are asked to sign in at your shop itself."),
      tick("buy", "Order while signed in", true, ""), tick("review", "Review what they bought", true, ""), tick("trade", "Ask for trade prices", true, ""),
    ] },
    changedBy,
  ],
}
