import { createHash } from "node:crypto"
import type { CollectionConfig, Field, Payload } from "payload"
import { type Ask, type Own, type Reason, REASONS, type Review } from "@/settings/reviews"
import { idOf, inShopsWith, isOwner, nobody, ownerOnly, refuse, somewhere } from "./access"
import { note } from "./history"

/**
 * What customers say about products they bought. The shop's server checks the purchase and sends the
 * review here. Every one waits until staff look at it. Staff never change a customer's stars or words.
 * No email, phone, address, person or order is kept: only two fingerprints that stop a second review.
 */
const MOST_WAITING = 500
const never = { create: () => false, update: () => false }
const theirs = (field: Field): Field => ({ ...field, access: never, admin: { ...(field as { admin?: object }).admin, readOnly: true } }) as Field
const hidden = (name: string): Field => ({ name, type: "text", required: true, access: { ...never, read: () => false }, admin: { hidden: true } })

export const Reviews: CollectionConfig = {
  slug: "reviews",
  labels: { singular: "Review", plural: "Reviews" },
  admin: { useAsTitle: "title", defaultColumns: ["title", "stars", "words", "state", "createdAt", "shop"], group: false, hideAPIURL: true, listSearchableFields: ["title", "words", "name"],
    description: "Only people who bought the product can send one. Show every honest review, also one with few stars: hiding bad ones misleads customers, and in many countries it is against the law. Refuse one only for a reason in the list. The customer sees that reason." },
  defaultSort: "-createdAt",
  disableDuplicate: true,
  indexes: [{ fields: ["shop", "product", "by"], unique: true }, { fields: ["shop", "proof"], unique: true }],
  // Showing a review changes what customers see, so deciding is a permission of its own.
  access: { create: nobody, read: inShopsWith("shop", ["reviews.decide", "shop.edit"]), update: inShopsWith("shop", "reviews.decide", true), delete: ownerOnly },
  hooks: {
    beforeOperation: [({ args, operation, req }) => {
      // What the person had on the screen, to compare with what the customer has sent since.
      if (operation === "update" && req.user) req.context.read = { words: (args.data as Own | undefined)?.words, stars: (args.data as Own | undefined)?.stars }
    }],
    beforeChange: [({ req, data, originalDoc, operation }) => {
      if (operation !== "update" || !req.user) return data
      const { words, stars } = (req.context.read ?? {}) as Partial<Own>
      if ((words !== undefined && words !== originalDoc.words) || (stars !== undefined && stars !== originalDoc.stars)) refuse("The customer changed this review while you had it open. Load the page again and read it once more.", 409)
      const state = data.state ?? originalDoc.state, reason = "reason" in data ? data.reason : originalDoc.reason
      if (state === "refused" && !reason) refuse("Choose why you refuse this review. The customer sees the reason.", 400)
      return { ...data, reason: state === "refused" ? reason : null, decidedBy: req.user.id }
    }],
    afterChange: [async ({ req, doc, previousDoc, operation }) => {
      if (operation !== "update" || !req.user) return
      const did = [doc.state !== previousDoc.state && (doc.state === "shown" ? "Showed" : doc.state === "refused" ? "Refused" : "Put back to waiting"), (doc.answer ?? "") !== (previousDoc.answer ?? "") && (doc.answer ? "Answered" : "Took back the answer to")].filter((x) => typeof x === "string")
      // Without the customer's name or words: these lines are kept for good.
      if (did.length) await note(req, { shop: doc.shop, what: "review", words: `${did.join(". ")} a review of ${doc.title} with ${doc.stars} of 5 stars` })
    }],
  },
  fields: [
    theirs({ name: "title", label: "Product", type: "text", required: true }),
    { type: "row", admin: { className: "said-parts" }, fields: [theirs({ name: "stars", type: "number", required: true, min: 1, max: 5, admin: { components: { Cell: "/components/cells#StarsCell" } } }), theirs({ name: "name", label: "Name the customer chose", type: "text", required: true }), theirs({ name: "lang", label: "Language", type: "select", required: true, options: [{ label: "English", value: "en" }, { label: "French", value: "fr" }] })] },
    theirs({ name: "words", label: "What the customer says", type: "textarea", required: true, admin: { components: { Field: "/components/said#Said" } } }),
    // The same three words in the database as a radio or a select.
    { name: "state", label: "What to do with it", type: "radio", required: true, index: true, defaultValue: "waiting", options: [{ label: "Waiting for a look", value: "waiting" }, { label: "Show it", value: "shown" }, { label: "Refuse it", value: "refused" }], admin: { layout: "horizontal", className: "choice" } },
    { name: "reason", label: "Why it is refused", type: "select", options: Object.entries(REASONS).map(([value, label]) => ({ value, label })), admin: { condition: (d) => d.state === "refused", description: "The customer sees this reason." } },
    { name: "answer", label: "Answer from the shop", type: "textarea", maxLength: 2000, admin: { description: "Everybody can read it under the review. Leave out what you know about the customer or the order." } },
    theirs({ name: "shop", type: "relationship", relationTo: "shops", required: true, index: true, admin: { position: "sidebar" } }),
    theirs({ name: "said", label: "Sent", type: "date", required: true, admin: { position: "sidebar", date: { pickerAppearance: "dayAndTime" } } }),
    { name: "decidedBy", label: "Last changed by", type: "relationship", relationTo: "staff", access: never, admin: { position: "sidebar", readOnly: true } },
    theirs({ name: "product", type: "text", required: true, admin: { hidden: true } }), hidden("by"), hidden("proof"),
  ],
}

/** How many reviews wait in the shops this person works in. None for somebody who may not decide. */
export const waiting = async (payload: Payload, user: unknown) => !somewhere(user, "reviews.decide") ? 0 :
  (await payload.count({ collection: "reviews", where: { state: { equals: "waiting" } }, overrideAccess: false, user: user as never })).totalDocs

/** What customers may see, newest first. A review keeps nothing here that tells who bought what. */
export async function shown(payload: Payload) {
  const open = await openShops(payload)
  const { docs } = await payload.find({ collection: "reviews", where: { state: { equals: "shown" } }, sort: "-said", depth: 0, pagination: false, overrideAccess: true })
  const shops: Record<string, Review[]> = {}
  for (const d of docs) {
    const key = open.get(idOf(d.shop)!)
    if (key) (shops[key] ??= []).push({ product: d.product, stars: d.stars, words: d.words, name: d.name, lang: d.lang, at: new Date(d.said).toISOString(), ...(d.answer?.trim() ? { answer: d.answer.trim() } : {}) })
  }
  const body = JSON.stringify({ shops })
  return { body, tag: `"${createHash("sha256").update(body).digest("base64url")}"` }
}
/** Published shops whose owner has switched reviews on, by number. */
async function openShops(payload: Payload) {
  const { docs } = await payload.find({ collection: "shops", draft: false, where: { and: [{ _status: { equals: "published" } }, { "selling.reviews": { equals: true } }] }, depth: 0, pagination: false, overrideAccess: true })
  return new Map(docs.map((s) => [s.id as number | string, s.key]))
}

export class NotTaken extends Error { constructor(readonly status: number, message: string) { super(message) } }
/** One request of the shop's server about one person's review of one product. */
export async function answer(payload: Payload, ask: Ask): Promise<Own | null> {
  const shop = [...(await openShops(payload))].find(([, key]) => key === ask.shop)?.[0] as number | undefined
  if (shop === undefined) throw new NotTaken(404, "This shop takes no reviews")
  const all = { collection: "reviews", overrideAccess: true } as const
  // The same order, or the same person with another order: either way it is the one review they have.
  const mine = await payload.find({ ...all, where: { and: [{ shop: { equals: shop } }, { product: { equals: ask.product } }, { or: [{ by: { equals: ask.by } }, { proof: { equals: ask.proof } }] }] }, depth: 0, limit: 2 })
  const own = mine.docs.find((d) => d.by === ask.by) ?? mine.docs[0]
  const tell = (d: { stars: number; words: string; name: string; state: Own["state"]; reason?: Reason | null }): Own => ({ stars: d.stars, words: d.words, name: d.name, state: d.state, reason: d.reason ?? null })
  if (ask.do === "find") return own ? tell(own) : null
  if (ask.do === "remove") { for (const d of mine.docs) await payload.delete({ ...all, id: d.id }); return null }
  const { stars, words, name } = ask
  if (own && own.stars === stars && own.words === words && own.name === name) return tell(own)
  // Whatever was decided was about the old words, and so was the answer.
  const said = { title: ask.title, stars, words, name, lang: ask.lang, said: new Date().toISOString(), state: "waiting" as const, reason: null, answer: null, decidedBy: null }
  if (own) return tell(await payload.update({ ...all, id: own.id, data: said, depth: 0 }))
  const { totalDocs } = await payload.count({ ...all, where: { and: [{ shop: { equals: shop } }, { state: { equals: "waiting" } }] } })
  if (totalDocs >= MOST_WAITING) throw new NotTaken(429, "Too many reviews are waiting in this shop")
  return tell(await payload.create({ ...all, data: { ...said, shop, product: ask.product, by: ask.by, proof: ask.proof }, depth: 0 }))
}
