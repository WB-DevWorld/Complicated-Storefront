import type { CollectionConfig, Endpoint, PayloadRequest } from "payload"
import { covers, idOf, may, nobody, ownerOnly, owns, refuse } from "./access"
import { note } from "./history"
import { isPermission, isRole, type Permission, PERMISSIONS, READY, ROLES, whole } from "./permissions"
import { above, fromName, type Known, madeRoles, nameOf, roleIn, rolesFor } from "./rights"
import { sent, together } from "./together"

const MOST = 50

/** Whether this person may give this role in this shop, or touch somebody who has it. Only an owner makes, changes or removes an owner. */
export const mayGive = (user: unknown, shop: unknown, role: Known) => may(user, shop, "staff.manage") && (role.role === "owner" ? owns(user, shop) : covers(user, shop, role.may))
export const MORE = "You can give and change only what you may do yourself. Ask the shop's owner."

const says = (list: readonly Permission[]) => list.map((p) => PERMISSIONS[p][1].toLowerCase()).join("; ")
const mustRun = (user: unknown, shop: unknown) => { if (!Number.isSafeInteger(shop) || !may(user, shop, "roles.manage")) refuse("You can change roles only in shops where you may do that") }
/** Nobody loses their access by surprise: a role in use is changed, or taken from its people first. */
async function inUse(req: PayloadRequest, role: number) {
  const all = { overrideAccess: true, req } as const
  return (await req.payload.count({ ...all, collection: "staff", where: { "shops.custom": { equals: role } } })).totalDocs
    + (await req.payload.count({ ...all, collection: "invitations", where: { and: [{ custom: { equals: role } }, { usedAt: { exists: false } }, { withdrawnAt: { exists: false } }, { expiresAt: { greater_than: new Date().toISOString() } }] } })).totalDocs
}

/**
 * Makes a role, or changes one: `id` for a role of the shop's own, `base` for its version of a
 * ready-made one. A role of its own can build on another (`on`): then it may do whatever that one may,
 * now and after every later change, and `permissions` is what comes on top.
 */
const save: Endpoint = { path: "/save", method: "post", handler: async (req) => {
  const { shop, id, base, name: typed, permissions, on } = await sent(req)
  const name = typeof typed === "string" ? typed.replace(/\s+/g, " ").trim() : ""
  if (!name || name.length > 40) refuse("Give the role a name of at most 40 letters", 400)
  if (!Array.isArray(permissions) || (!permissions.length && !on) || !permissions.every(isPermission)) refuse("Tick at least one thing this role may do", 400)
  if (base === "owner") refuse("The owner's role can't be changed", 400)
  if (base !== undefined && !isRole(base)) refuse("There is no such ready-made role", 400)
  if (base !== undefined && id !== undefined) refuse("Name one role", 400)
  const below = on ? fromName(on) : null
  if (on && (!below || below.role === "owner")) refuse("There is no such role to build on", 400)
  if (on && base) refuse("Only a role of your own can build on another", 400)
  let done: number | undefined
  await together(req, async (user) => {
    mustRun(user, shop)
    const made = await madeRoles(req.payload, [shop as number], req), was = base ? roleIn(made, shop, base) : id === undefined ? null : roleIn(made, shop, "custom", id)
    if (id !== undefined && !was) return refuse("There is no such role in this shop", 404)
    const under = below ? roleIn(made, shop, below.role, below.custom) : null
    if (below && !under) return refuse("There is no such role to build on", 400)
    const mine = was?.custom ? nameOf(was) : null, users = was ? above(made, nameOf(was)) : []
    if (mine && under && (nameOf(under) === mine || users.some((r) => `custom:${r.id}` === nameOf(under)))) refuse(`“${under.name}” already builds on this role`, 400)
    const now = whole([...(under?.may ?? []), ...permissions as Permission[]]), top = whole(permissions as Permission[]).filter((p) => !under?.may.includes(p))
    if (!covers(user, shop, now) || (was && !covers(user, shop, was.may))) refuse(MORE)
    if (rolesFor(made, shop).some((r) => r.name.toLowerCase() === name.toLowerCase() && !(was && r.role === was.role && r.custom === was.custom))) refuse("This shop has a role with this name already", 400)
    if (!was?.id && made.length >= MOST) refuse(`A shop can have ${MOST} roles of its own. Delete one first.`, 400)
    const all = { collection: "roles", depth: 0, overrideAccess: true, req } as const, data = { shop: shop as number, name, permissions: top, follows: under ? nameOf(under) : null, ...(base ? { base: base as Exclude<typeof base, "owner"> } : {}) }
    done = (was?.id ? await req.payload.update({ ...all, id: was.id, data }) : await req.payload.create({ ...all, data: data as never })).id as number
    const more = now.filter((p) => !was?.may.includes(p)), less = (was?.may ?? []).filter((p) => !now.includes(p))
    const words = !was ? `Made the role “${name}”${under ? `, which builds on “${under.name}”` : ""}. It may: ${says(now)}` : [`Changed the role “${was.name}”${was.name === name ? "" : ` to “${name}”`}`, more.length && `It may now also: ${says(more)}`, less.length && `No longer: ${says(less)}`, under?.name !== was.on?.name && (under ? `It now builds on “${under.name}”` : "It no longer builds on another role"), (more.length || less.length) && users.length && `The same goes for what builds on it: ${users.map((r) => `“${r.name}”`).join(", ")}`].filter(Boolean).join(". ")
    await note(req, { shop, what: "role", words })
  })
  return Response.json({ id: done }, { headers: { "cache-control": "no-store" } })
} }

/** Deletes a role of the shop's own, or goes back to the ready-made version of one. */
const drop: Endpoint = { path: "/delete", method: "post", handler: async (req) => {
  const { shop, id } = await sent(req)
  await together(req, async (user) => {
    mustRun(user, shop)
    const made = await madeRoles(req.payload, [shop as number], req), found = made.find((r) => r.id === id)
    if (!found) return refuse("There is no such role in this shop", 404)
    const base = isRole(found.base) ? READY[found.base] : null
    // Going back can also give more than the shop's own version did.
    if (!covers(user, shop, whole(found.permissions ?? [])) || (base && !covers(user, shop, base.may))) refuse(MORE)
    if (!base && await inUse(req, found.id)) refuse("Somebody has this role, or is invited to it. Give them another one first.", 409)
    const users = base ? [] : above(made, `custom:${found.id}`)
    if (users.length) refuse(`${users.map((r) => `“${r.name}”`).join(" and ")} ${users.length === 1 ? "builds" : "build"} on this role. Change that first.`, 409)
    await req.payload.delete({ collection: "roles", id: found.id, overrideAccess: true, req })
    await note(req, { shop, what: "role", words: base ? `Put the role “${found.name}” back to the ready-made “${base.name}”` : `Deleted the role “${found.name}”` })
  })
  return Response.json({ done: true }, { headers: { "cache-control": "no-store" } })
} }

/**
 * The roles a shop made itself, and its own versions of the ready-made ones (`base`). Each belongs to
 * one shop and means nothing in another. They change only through the two buttons below, which let
 * nobody hand out, or take away, a permission they don't have themselves.
 */
export const Roles: CollectionConfig = {
  slug: "roles", admin: { hidden: true, useAsTitle: "name" }, lockDocuments: false,
  // Here and not with those of the whole dashboard: Payload gives every address under /roles to this list.
  endpoints: [save, drop],
  access: { create: nobody, read: ownerOnly, update: nobody, delete: nobody },
  indexes: [{ fields: ["shop", "name"], unique: true }],
  fields: [
    { name: "shop", type: "relationship", relationTo: "shops", required: true, index: true }, { name: "name", type: "text", required: true, maxLength: 40 },
    { name: "base", type: "select", options: ROLES.filter((r) => r !== "owner") },
    { name: "follows", type: "text", maxLength: 20 },
    // Not a list of choices for the database, so that a new permission needs no step there. What isn't in permissions.ts gives nothing.
    { name: "permissions", type: "json", required: true, validate: (v: unknown) => (Array.isArray(v) && v.every(isPermission)) || "Permissions from the list" },
  ],
}
