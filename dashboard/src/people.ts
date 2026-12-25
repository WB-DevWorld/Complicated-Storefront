import { createHash, randomBytes } from "node:crypto"
import type { CollectionConfig, Endpoint, Payload, PayloadRequest, Where } from "payload"
import { idOf, isOwner, nobody, refuse, type Role, runs, seesAllOf } from "./access"
import { sessionOf, withStops } from "./auth"
import { note, ROLE } from "./history"
import { sent, together } from "./together"

/**
 * Who works in a shop, and inviting somebody. The link holds 32 random bytes and is shown once: the
 * database keeps only its fingerprint, so a copy of the database invites nobody. The part after `#`
 * never reaches a server or its log by itself, nor a chat program that looks at the link first.
 */
const DAYS = 7, MOST_OPEN = 50
const ROLES = Object.keys(ROLE) as Role[]
type Id = number | string
type Row = { id?: string | null; shop: unknown; role: Role }
/** What each role already includes. "orders" stands apart: an editor sees no orders. */
const INCLUDES: Record<Role, Role[]> = { owner: ["owner", "publisher", "editor", "orders"], publisher: ["publisher", "editor"], editor: ["editor"], orders: ["orders"] }

/** Closed to everybody through the ordinary API. What people see of them comes from `peopleOf`. */
export const Invitations: CollectionConfig = {
  slug: "invitations", admin: { hidden: true }, lockDocuments: false, access: { create: nobody, read: nobody, update: nobody, delete: nobody },
  fields: [
    { name: "tokenHash", type: "text", required: true, unique: true, index: true }, { name: "role", type: "select", required: true, options: [...ROLES] },
    { name: "shops", type: "relationship", relationTo: "shops", hasMany: true, required: true }, { name: "note", type: "text", maxLength: 80 },
    { name: "by", type: "relationship", relationTo: "staff" }, { name: "expiresAt", type: "date", required: true },
    { name: "withdrawnAt", type: "date" }, { name: "usedAt", type: "date" }, { name: "usedBy", type: "relationship", relationTo: "staff" },
  ],
}
const waitingNow = (): Where => ({ and: [{ usedAt: { exists: false } }, { withdrawnAt: { exists: false } }, { expiresAt: { greater_than: new Date().toISOString() } }] })

const TOKEN = /^[A-Za-z0-9_-]{43}$/, hashOf = (token: string) => createHash("sha256").update(token).digest("hex")
const GONE = "This invitation doesn't work any more. It was used or withdrawn, or it is older than seven days. Ask for a new one."
const answer = (body: object) => Response.json(body, { headers: { "cache-control": "no-store" } })
/** The invitation of this link, if it can still be used. Whoever wrote it must still run every shop in it. */
async function invitationOf(req: PayloadRequest, token: unknown) {
  if (typeof token !== "string" || !TOKEN.test(token)) return refuse(GONE, 410)
  const all = { depth: 0, overrideAccess: true, req } as const
  const [found] = (await req.payload.find({ ...all, collection: "invitations", limit: 1, where: { and: [{ tokenHash: { equals: hashOf(token) } }, waitingNow()] } })).docs
  const by = found?.by && await req.payload.findByID({ ...all, collection: "staff", id: idOf(found.by) as number, disableErrors: true })
  if (!found || !by) return refuse(GONE, 410)
  const inviter = await withStops(req.payload, by, req), shops = found.shops.map((s) => idOf(s) as number)
  if (!shops.length || !shops.every((s) => runs(inviter, s))) return refuse("The person who invited you may not invite people to this shop any more. Ask for a new invitation.", 410)
  return { id: found.id, role: found.role as Role, shops, by: by.name }
}

const invite: Endpoint = { path: "/people/invite", method: "post", handler: async (req) => {
  const { role, shops, note: name } = await sent(req)
  if (!ROLES.includes(role as Role)) refuse("Choose what the person may do", 400)
  const ids = [...new Set(Array.isArray(shops) ? shops : [])] as number[]
  if (!ids.length || ids.length > 100 || !ids.every((x) => Number.isSafeInteger(x))) refuse("Choose at least one shop", 400)
  const token = randomBytes(32).toString("base64url"), expiresAt = new Date(Date.now() + DAYS * 86_400_000).toISOString()
  await together(req, async (user) => {
    if (!user || !ids.every((s) => runs(user, s))) refuse("You can invite people only to shops you run")
    const { totalDocs: known } = await req.payload.count({ collection: "shops", where: { id: { in: ids } }, overrideAccess: true, req })
    if (known !== ids.length) refuse("One of these shops doesn't exist", 400)
    const { totalDocs: open } = await req.payload.count({ collection: "invitations", where: { and: [{ by: { equals: req.user!.id } }, waitingNow()] }, overrideAccess: true, req })
    if (open >= MOST_OPEN) refuse(`You already have ${MOST_OPEN} invitations that nobody has used. Withdraw some first.`, 429)
    await req.payload.create({ collection: "invitations", data: { tokenHash: hashOf(token), role: role as Role, shops: ids, note: typeof name === "string" ? name.trim().slice(0, 80) || null : null, by: req.user!.id as number, expiresAt }, overrideAccess: true, req })
    for (const shop of ids) await note(req, { shop, what: "invited", words: `Invited somebody as ${ROLE[role as Role]}` })
  })
  return answer({ link: `${process.env.DASHBOARD_ORIGIN}/invitation#${token}`, expiresAt })
} }

const withdraw: Endpoint = { path: "/people/withdraw", method: "post", handler: async (req) => {
  const { id } = await sent(req)
  await together(req, async (user) => {
    const found = Number.isSafeInteger(id) ? (await req.payload.find({ collection: "invitations", where: { and: [{ id: { equals: id } }, waitingNow()] }, limit: 1, depth: 0, overrideAccess: true, req })).docs[0] : undefined
    if (!found || !found.shops.every((s) => runs(user, s))) return refuse("There is no such open invitation in your shops", 404)
    await req.payload.update({ collection: "invitations", id: found.id, data: { withdrawnAt: new Date().toISOString() }, overrideAccess: true, req })
    for (const shop of found.shops) await note(req, { shop, what: "withdrawn", words: `Withdrew an invitation as ${ROLE[found.role as Role]}` })
  })
  return answer({ done: true })
} }

const remove: Endpoint = { path: "/people/remove", method: "post", handler: async (req) => {
  const { staff, shop } = await sent(req)
  await together(req, async (user) => {
    if (!Number.isSafeInteger(staff) || !Number.isSafeInteger(shop) || !runs(user, shop)) refuse("You can remove people only from shops you run")
    const here = (await worksIn(req.payload, shop as number, req)), them = here.find((p) => p.id === staff)
    if (!them) return refuse("This person doesn't work in this shop", 404)
    const left = here.filter((p) => p.id !== staff && rolesIn(p, shop as number).includes("owner"))
    if (!isOwner(user) && rolesIn(them, shop as number).includes("owner") && !left.length) refuse("This is the shop's last brand owner. Invite another one first.", 409)
    await req.payload.update({ collection: "staff", id: them.id, data: { shops: (them.shops ?? []).filter((s) => idOf(s.shop) !== shop) as { shop: number; role: Role }[] }, depth: 0, overrideAccess: true, req })
  })
  return answer({ done: true })
} }

/** What the link offers, for the page to show. Whoever has the link may read this much. */
const look: Endpoint = { path: "/invitation/look", method: "post", handler: async (req) => {
  const found = await invitationOf(req, (await sent(req)).token), session = await sessionOf(req.headers)
  const { docs } = await req.payload.find({ collection: "shops", where: { id: { in: found.shops } }, draft: true, depth: 0, pagination: false, sort: "name", select: { name: true }, overrideAccess: true })
  return answer({ role: found.role, by: found.by, shops: docs.map((s) => s.name), session: session.state, person: session.state === "active" ? session.person.name ?? session.person.email ?? session.person.id : null })
} }

/**
 * The only thing a signed-in person who isn't staff can do here. `req.user` is empty for them, so who
 * they are comes from AccessLobby's session, and what they may become only from the invitation.
 */
const accept: Endpoint = { path: "/invitation/accept", method: "post", handler: async (req) => {
  const { token } = await sent(req), session = await sessionOf(req.headers)
  if (session.state === "unavailable") refuse("We can't check your sign-in right now. Please try again in a minute.", 503)
  if (session.state !== "active") return refuse("Sign in first", 401)
  const { person } = session
  await together(req, async () => {
    const found = await invitationOf(req, token), all = { collection: "staff", depth: 0, overrideAccess: true, req } as const
    const [had] = (await req.payload.find({ ...all, where: { person: { equals: person.id } }, limit: 1 })).docs, rows = (had?.shops ?? []) as Row[]
    // Said before the link is used up, so that it still works for the person it was meant for.
    const missing = found.shops.filter((shop) => !rows.some((r) => idOf(r.shop) === shop && INCLUDES[r.role].includes(found.role)))
    if (had?.platform || !missing.length) return refuse("You already have this access. The invitation is still good for somebody else.", 409)
    const kept = rows.filter((r) => !(missing.includes(idOf(r.shop) as number) && INCLUDES[found.role].includes(r.role)))
    const shops = [...kept, ...missing.map((shop) => ({ shop, role: found.role }))] as { shop: number; role: Role }[]
    const name = had?.name ?? person.name ?? "New colleague"
    req.context.actor = { name }; req.context.invitedBy = found.by
    const staff = had ? await req.payload.update({ ...all, id: had.id, data: { shops } }) : await req.payload.create({ ...all, data: { person: person.id, name, email: person.email ?? undefined, platform: false, shops } })
    await req.payload.update({ collection: "invitations", id: found.id, data: { usedAt: new Date().toISOString(), usedBy: staff.id }, overrideAccess: true, req })
  })
  return answer({ done: true })
} }
export const peopleEndpoints = [invite, withdraw, remove, look, accept]

type Worker = { id: number; name: string; shops?: Row[] | null }
export const rolesIn = (p: { shops?: Row[] | null }, shop: Id) => (p.shops ?? []).filter((s) => idOf(s.shop) === shop).map((s) => s.role)
/** Everybody with a role in this shop. Platform owners need none, and brands aren't told who they are. */
export const worksIn = async (payload: Payload, shop: number, req?: PayloadRequest): Promise<Worker[]> =>
  (await payload.find({ collection: "staff", where: { and: [{ "shops.shop": { equals: shop } }, { platform: { not_equals: true } }] }, sort: "name", depth: 0, pagination: false, overrideAccess: true, req })).docs as Worker[]
/** For the page: one shop's people and open invitations, with nothing about other shops of the same people. */
export async function peopleOf(payload: Payload, user: unknown, shop: number) {
  if (!seesAllOf(user, shop)) return refuse("You don't run this shop")
  const staff = (await worksIn(payload, shop)).map((p) => ({ id: p.id, name: p.name, roles: rolesIn(p, shop) }))
  const open = (await payload.find({ collection: "invitations", where: { and: [{ shops: { in: [shop] } }, waitingNow()] }, sort: "-createdAt", depth: 0, pagination: false, overrideAccess: true })).docs
  // One that also names a shop this person doesn't run belongs to somebody else.
  return { staff, invitations: open.filter((i) => i.shops.every((s) => seesAllOf(user, s))).map((i) => ({ id: i.id, role: i.role as Role, note: i.note ?? null, expiresAt: i.expiresAt, shops: i.shops.length })) }
}
