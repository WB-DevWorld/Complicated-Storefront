import type { Access, SanitizedConfig, Where } from "payload"
import { isOwner, nobody, shopsWith } from "./access"
import { EDITS } from "./permissions"

/**
 * Payload notes who has a form open, so that two people don't write over each other, and lets every
 * signed-in person read, move and delete all of these notes. Here each sees those of their own shops.
 * Payload adds this list itself, so its rules can only be set once the settings are made.
 */
const mine: Access = async ({ req }) => {
  if (isOwner(req.user)) return true
  const shops = shopsWith(req.user, EDITS, true)
  if (!req.user) return false
  const ways: Where[] = [{ and: [{ "user.relationTo": { equals: "staff" } }, { "user.value": { equals: req.user.id } }] }]
  const about = (collection: string, ids: unknown[]) => { if (ids.length) ways.push({ and: [{ "document.relationTo": { equals: collection } }, { "document.value": { in: ids } }] }) }
  about("shops", shops)
  if (shops.length) for (const collection of ["pages", "articles", "menus", "pictures", "reviews"] as const)
    about(collection, (await req.payload.find({ collection, where: { shop: { in: shops } }, depth: 0, pagination: false, select: {}, overrideAccess: true })).docs.map((d) => d.id))
  return { or: ways }
}
export function ownLocks(config: SanitizedConfig) {
  const list = config.collections.find((c) => c.slug === "payload-locked-documents")
  // Payload itself makes the notes, on the server and past these rules.
  if (list) list.access = { ...list.access, create: nobody, read: mine, update: mine, delete: mine }
  return config
}
