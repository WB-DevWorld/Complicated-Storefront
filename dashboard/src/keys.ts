import type { CollectionConfig, Field } from "payload"
import { idOf, isOwner, ownerOnly, refuse } from "./access"
import { changedBy } from "./pages"
import { check, remember } from "./publish"
import { type Kind, lockUp, vaultOn } from "./sealed"

/**
 * The keys of each shop, so that a new shop needs nobody at its server. Kept only locked
 * (src/lib/vault.ts). A key goes in and never comes out: no form, list, answer or log shows it.
 */
const OFF = "Not switched on: this dashboard and the shop's server need the same VAULT_KEY first, of 32 characters or more. Until then, keys are typed on the shop's server, and the shop's form names them."
const never = { create: () => false, update: () => false }
const made = (name: string, label: string, admin: object = {}, type: "text" | "textarea" = "text"): Field => ({ name, label, type, access: never, admin: { readOnly: true, condition: (d) => Boolean(d[name]), ...admin } }) as Field
/** Never stored and never answered. Payload makes such a field read-only in its form unless told otherwise. */
const inOnly = { virtual: true, hooks: { afterRead: [() => null] } } as const
const isPair = (d: { kind?: Kind }) => d.kind === "customer" || d.kind === "signin"

export const Keys: CollectionConfig = {
  slug: "keys",
  labels: { singular: "Key", plural: "Keys" },
  admin: { useAsTitle: "setting", defaultColumns: ["setting", "kind", "shop", "last", "updatedAt", "changedBy"], group: "Platform", hideAPIURL: true, hidden: ({ user }) => !isOwner(user), disableCopyToLocale: true,
    description: vaultOn() ? "A shop's keys, kept locked. Nobody can read a key here again, only replace or remove it. The shop uses a new one within about 15 seconds." : OFF },
  disableDuplicate: true,
  disableBulkEdit: true,
  indexes: [{ fields: ["shop", "kind"], unique: true }],
  access: { create: ownerOnly, read: ownerOnly, update: ownerOnly, delete: ownerOnly },
  hooks: {
    beforeChange: [async ({ req, data, originalDoc, operation }) => {
      if (!vaultOn()) refuse(OFF, 503)
      const { value, make, ...kept } = data as Record<string, unknown> & { value?: string | null; make?: boolean | null }
      const shop = idOf(originalDoc?.shop) ?? idOf(data.shop), kind = (originalDoc?.kind ?? data.kind) as Kind
      if (!shop) return refuse("Choose a shop first", 400)
      // The newest draft, because a new shop has nothing else, and its short name can still change there.
      const found = (await req.payload.find({ collection: "shops", where: { id: { equals: shop } }, draft: true, depth: 0, limit: 1, overrideAccess: true, req })).docs[0]
      if (!found?.key) return refuse("Choose a shop that has a short name", 400)
      if (operation === "create" && (await req.payload.count({ collection: "keys", where: { and: [{ shop: { equals: shop } }, { kind: { equals: kind } }] }, overrideAccess: true, req })).totalDocs) refuse("This shop has a key of this kind already. Open that one to replace it.", 409)
      await remember(req, shop)
      const text = value?.trim(), pair = make === true
      if (text && pair) refuse("Paste a key, or make a new pair, not both", 400)
      if (!text && !pair && operation === "create") refuse(kind === "medusa" ? "Paste the key" : "Paste the key, or tick Make a new key pair", 400)
      // Nobody can have the public half of a pair that is made now, so it waits.
      return { ...kept, shop, kind, changedBy: req.user?.id ?? null, ...(text || pair ? lockUp(found.key, kind, text) : {}), ...(pair ? { ready: false } : {}) }
    }],
    // The records name the keys, so the shop hears of a new one with its next question. A public shop can't be left without the one it needs.
    afterChange: [async ({ req, doc }) => check(req, idOf(doc.shop))],
    beforeDelete: [async ({ req, id }) => { await remember(req, idOf((await req.payload.findByID({ collection: "keys", id, depth: 0, overrideAccess: true, req })).shop)) }],
    afterDelete: [async ({ req, doc }) => check(req, idOf(doc.shop))],
  },
  fields: [
    { type: "row", fields: [
      { name: "shop", type: "relationship", relationTo: "shops", required: true, index: true, access: { update: () => false }, admin: { allowCreate: false, allowEdit: false } },
      { name: "kind", label: "What it is for", type: "select", required: true, defaultValue: "medusa", access: { update: () => false }, options: [{ label: "Medusa: the shop's publishable key", value: "medusa" }, { label: "Customers: proves a signed-in customer to Medusa", value: "customer" }, { label: "Sign-in: proves the shop to AccessLobby", value: "signin" }] },
    ] },
    { ...inOnly, name: "make", label: "Make a new key pair", type: "checkbox", admin: { readOnly: false, disableListColumn: true, disableListFilter: true, condition: isPair, description: "The private half is made and locked here, and nobody ever sees it. The public half shows below after saving. It replaces the key this shop has." } } as Field,
    { ...inOnly, name: "value", label: "The key", type: "textarea", admin: { readOnly: false, rows: 3, disableListColumn: true, disableListFilter: true, autoComplete: "off", condition: (d) => !d.make, description: "Paste it to save or replace it. It never shows again. Medusa's starts with pk_ and is under Settings, Publishable API keys, one for each shop's sales channel." } } as Field,
    made("publicHalf", "Public half", { rows: 6, description: "Not a secret. For a customer key, Medusa's team adds it to SHOP_SIGN_IN_KEYS. For a sign-in key, register it with the shop's client in AccessLobby." }, "textarea"),
    { name: "ready", label: "The other side has the public half: use this key", type: "checkbox", defaultValue: false, admin: { condition: isPair, description: "Until this is ticked the shop goes on without this key. Ticked too early, customers can't open their accounts." } },
    made("setting", "Its name in the shop's record"),
    made("last", "Its last characters"),
    { name: "sealed", type: "textarea", hidden: true, access: { ...never, read: () => false }, admin: { hidden: true } },
    { name: "sealedFor", type: "text", hidden: true, access: { ...never, read: () => false }, admin: { hidden: true } },
    changedBy,
  ],
}
