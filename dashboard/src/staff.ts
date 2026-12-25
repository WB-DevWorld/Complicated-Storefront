import type { CollectionConfig, FieldAccess } from "payload"
import { isOwner, ownerField, ownerOnly } from "./access"
import { strategy } from "./auth"
import { noteStaff } from "./history"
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
  admin: { useAsTitle: "name", defaultColumns: ["name", "email", "platform", "updatedAt"], group: "Platform", hideAPIURL: true, hidden: ({ user }) => !isOwner(user), description: "Who may work here, and in which shops. The easy way is to invite them, under People and shops. Or ask the person to sign in once: the page shows their number." },
  access: {
    admin: ({ req }) => Boolean(req.user),
    read: ({ req }) => isOwner(req.user) || (req.user ? { id: { equals: req.user.id } } : false),
    create: ownerOnly, update: ownerOnly, delete: ({ req, id }) => isOwner(req.user) && id !== req.user?.id, unlock: ownerOnly,
  },
  hooks: {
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
        { name: "role", type: "select", required: true, defaultValue: "editor", options: [{ label: "Editor: saves drafts", value: "editor" }, { label: "Publisher: also publishes", value: "publisher" }, { label: "Orders: sees orders and customers only", value: "orders" }, { label: "Brand owner: runs the shop", value: "owner" }] },
      ] }] },
  ],
}
