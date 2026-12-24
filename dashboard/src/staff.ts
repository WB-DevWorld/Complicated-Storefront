import type { CollectionConfig } from "payload"
import { isOwner, ownerField, ownerOnly } from "./access"
import { strategy } from "./auth"
import { unstick } from "./shops"

export const Staff: CollectionConfig = {
  slug: "staff",
  labels: { singular: "Staff member", plural: "Staff" },
  auth: { disableLocalStrategy: true, strategies: [strategy] },
  admin: { useAsTitle: "name", defaultColumns: ["name", "email", "platform", "updatedAt"], group: "Platform", hideAPIURL: true, hidden: ({ user }) => !isOwner(user), description: "Who may work here, and in which shops. Ask the person to sign in once: the page shows their number." },
  access: {
    admin: ({ req }) => Boolean(req.user),
    read: ({ req }) => isOwner(req.user) || (req.user ? { id: { equals: req.user.id } } : false),
    create: ownerOnly, update: ownerOnly, delete: ({ req, id }) => isOwner(req.user) && id !== req.user?.id, unlock: ownerOnly,
  },
  fields: [
    unstick,
    { name: "name", type: "text", required: true },
    { name: "email", type: "email", admin: { description: "Only a note for you. It gives no access." } },
    { name: "person", label: "AccessLobby number", type: "text", required: true, unique: true, index: true, access: { update: ownerField },
      validate: (v: unknown) => (typeof v === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v)) || "The number shown on the sign-in page, with small letters" },
    { name: "platform", label: "Platform owner", type: "checkbox", defaultValue: false, admin: { components: { Cell: "/components/cells#RoleCell" }, description: "May do everything in every shop, including payments, addresses and staff." } },
    { name: "shops", label: "Works in", type: "array", labels: { singular: "Shop", plural: "Shops" }, admin: { condition: (d) => !d.platform, description: "Without a shop, this person can come in but sees nothing." },
      fields: [{ type: "row", fields: [
        { name: "shop", type: "relationship", relationTo: "shops", required: true },
        { name: "role", type: "select", required: true, defaultValue: "editor", options: [{ label: "Editor: saves drafts", value: "editor" }, { label: "Publisher: also publishes", value: "publisher" }] },
      ] }] },
  ],
}
