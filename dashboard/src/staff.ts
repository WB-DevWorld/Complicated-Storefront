import { type CollectionConfig, type FieldAccess, isolateObjectProperty, type Where } from "payload"
import { idOf, isOwner, ownerField, ownerOnly, refuse } from "./access"
import { strategy } from "./auth"
import { noteStaff } from "./history"
import { READY, ROLES } from "./permissions"
import { madeRoles, roleIn, type Row } from "./rights"
import { unstick } from "./shops"

/**
 * Only the platform owner reads these of somebody else. Without it, a search such as
 * `where[changedBy.shops.shop]` in one's own shop tells where else a colleague works.
 */
const own: FieldAccess = ({ req, doc }) => isOwner(req.user) || (doc?.id !== undefined && doc.id === req.user?.id)
export const Staff: CollectionConfig = {
  slug: "staff",
  labels: { singular: "Staff member", plural: "Staff" },
  auth: { disableLocalStrategy: true, strategies: [strategy] },
  admin: { useAsTitle: "name", defaultColumns: ["name", "email", "platform", "updatedAt"], group: false, hideAPIURL: true, hidden: ({ user }) => !isOwner(user), description: "Who may work here, and in which shops. The easy way is to invite them, under People and shops. Or ask the person to sign in once: the page shows their number." },
  access: {
    admin: ({ req }) => Boolean(req.user),
    read: ({ req }) => isOwner(req.user) || (req.user ? { id: { equals: req.user.id } } : false),
    create: ownerOnly, update: ownerOnly, delete: ({ req, id }) => isOwner(req.user) && id !== req.user?.id, unlock: ownerOnly,
  },
  hooks: {
    beforeChange: [async ({ req, data }) => {
      const rows = (data.shops ?? []) as Row[], made = await madeRoles(req.payload, rows.flatMap((r) => (r.role === "custom" ? idOf(r.shop) ?? [] : [])), isolateObjectProperty(req, ["locale", "fallbackLocale"]))
      for (const r of rows) {
        // The whole of the last day, whatever hour the calendar sent.
        if (r.until) r.until = `${new Date(r.until).toISOString().slice(0, 10)}T23:59:59.999Z`
        if (r.role !== "custom") r.custom = null
        else if (!roleIn(made, r.shop, r.role, r.custom)) refuse("Choose a role that this shop made itself. A role of one shop means nothing in another.", 400)
        if (r.role === "owner" && r.until) refuse("An owner has no last day. Choose another role for somebody who helps for a while.", 400)
      }
      return data
    }],
    afterChange: [async ({ req, doc, previousDoc, operation }) => noteStaff(req, doc, operation === "update" ? previousDoc : undefined)],
    afterDelete: [async ({ req, doc }) => noteStaff(req, undefined, doc)],
  },
  fields: [
    unstick,
    { name: "name", type: "text", required: true },
    { name: "email", type: "email", access: { read: own }, admin: { description: "Only a note for you. It gives no access." } },
    { name: "person", label: "AccessLobby number", type: "text", required: true, unique: true, index: true, access: { read: own, update: ownerField },
      validate: (v: unknown) => (typeof v === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v)) || "The number shown on the sign-in page, with small letters" },
    { name: "platform", label: "Platform owner", type: "checkbox", defaultValue: false, access: { read: own }, admin: { components: { Cell: "/components/cells#RoleCell" }, description: "May do everything in every shop, including payments, addresses and staff." } },
    { name: "shops", label: "Works in", type: "array", access: { read: own }, labels: { singular: "Shop", plural: "Shops" }, admin: { condition: (d) => !d.platform, description: "Without a shop, this person can come in but sees nothing." },
      fields: [{ type: "row", fields: [
        { name: "shop", type: "relationship", relationTo: "shops", required: true },
        { name: "role", type: "select", required: true, defaultValue: "editor", options: [...ROLES.map((value) => ({ label: READY[value].name, value })), { label: "A role this shop made itself", value: "custom" }] },
        { name: "custom", label: "Which one", type: "relationship", relationTo: "roles", admin: { allowCreate: false, allowEdit: false, condition: (_, row) => row?.role === "custom" }, filterOptions: ({ siblingData }) => { const shop = idOf((siblingData as { shop?: unknown }).shop); return shop ? { and: [{ shop: { equals: shop } } as Where, { base: { exists: false } }] } : false } },
        { name: "off", label: "Switched off", type: "checkbox", defaultValue: false },
        { name: "until", label: "Works here until", type: "date", admin: { date: { pickerAppearance: "dayOnly" }, description: "Empty: for good." } },
      ] }] },
  ],
}
