import { forStaff } from "./called"
import { createHash, randomBytes } from "node:crypto"
import type { CollectionConfig, Endpoint, Payload, PayloadRequest, Where } from "payload"
import { lastDid } from "./activity"
import { endsIn, idOf, isOwner, may, nobody, refuse, sees } from "./access"
import { sessionOf } from "./auth"
import { dayOf } from "./components/when"
import { note } from "./history"
import { roomFor } from "./opening"
import { OF_SELLERS, type Permission, PERMISSIONS, READY, type Role, ROLES } from "./permissions"
import { endOf, type Known, lastEnd, madeRoles, nameOf, roleIn, rolesFor, type Row, withRights, works } from "./rights"
import { mayGive, MORE } from "./roles"
import { marketsAmong } from "./sellers"
import { sent, together } from "./together"

/**
 * Who works in a shop, and inviting somebody. The link holds 32 random bytes and is shown once: the
 * database keeps only its fingerprint, so a copy of the database invites nobody. The part after `#`
 * never reaches a server or its log by itself, nor a chat program that looks at the link first.
 */
const DAYS = 7, MOST_OPEN = 50
type Id = number | string
type Stored = { shop: number; role: Row["role"]; custom?: number | null; off?: boolean | null; until?: string | null }[]
/** How a line of the history or a page names a role. */
const called = (r: Known) => (r.custom || r.changed ? `“${r.name}”` : r.name.toLowerCase())
/** The role a page asks for in each of these shops. */
async function chosen(req: PayloadRequest, shops: Id[], role: unknown, custom: unknown): Promise<Known[] | null> {
  const made = await madeRoles(req.payload, shops, req), all = shops.map((s) => roleIn(made, s, role, custom))
  return all.every((r) => r !== null) ? all : null
}
/** Whether what somebody has here already holds this role. An owner is more than all permissions together. */
const holds = (has: Known, role: Known) => (has.role === role.role && has.custom === role.custom) || (role.role !== "owner" && role.may.every((p) => has.may.includes(p)))

/** Until when somebody works here, as a page sent it: a day, or null for good. Only an owner's work has no last day. */
function lastDay(day: unknown, roles: Known[]): string | null {
  if (day === null || day === undefined || day === "") return null
  if (roles.some((r) => r.role === "owner")) refuse("An owner has no last day. Choose another role for somebody who helps for a while.", 400)
  return endOf(day) ?? refuse("Choose a last day from today on, at most three years away", 400)
}
/** Somebody whose own work here ends gives nobody theirs for longer. */
const lasts = (user: unknown, shop: unknown, until: string | null | undefined) => { const end = endsIn(user, shop); return !end || Boolean(until && Date.parse(until) <= Date.parse(end)) }
const LONGER = "Your own work in this shop has a last day. You can't give anybody theirs for longer. Ask an owner."

/** Closed to everybody through the ordinary API. What people see of them comes from `peopleOf`. */
export const Invitations: CollectionConfig = {
  slug: "invitations", admin: { hidden: true }, lockDocuments: false, access: { create: nobody, read: nobody, update: nobody, delete: nobody },
  fields: [
    { name: "tokenHash", type: "text", required: true, unique: true, index: true }, { name: "role", type: "select", required: true, options: [...ROLES, "custom"] }, { name: "custom", type: "relationship", relationTo: "roles" },
    { name: "shops", type: "relationship", relationTo: "shops", hasMany: true }, /** For somebody who opens this company's shops. Then it names no shop. */ { name: "brand", type: "relationship", relationTo: "brands" }, { name: "note", type: "text", maxLength: 80 }, { name: "until", type: "date" },
    { name: "by", type: "relationship", relationTo: "staff" }, { name: "expiresAt", type: "date", required: true },
    { name: "withdrawnAt", type: "date" }, { name: "usedAt", type: "date" }, { name: "usedBy", type: "relationship", relationTo: "staff" },
  ],
}
const waitingNow = (): Where => ({ and: [{ usedAt: { exists: false } }, { withdrawnAt: { exists: false } }, { expiresAt: { greater_than: new Date().toISOString() } }] })

const TOKEN = /^[A-Za-z0-9_-]{43}$/, hashOf = (token: string) => createHash("sha256").update(token).digest("hex")
const GONE = "This invitation doesn't work any more. It was used or withdrawn, or it is older than seven days. Ask for a new one."
const answer = (body: object) => Response.json(body, { headers: { "cache-control": "no-store" } })
/** Asks for the person who opens a company's shops. Only the platform owner gives this, so it is looked at apart from the shops' own invitations. */
async function openerOf(req: PayloadRequest, token: unknown) {
  if (typeof token !== "string" || !TOKEN.test(token)) return null
  const all = { depth: 0, overrideAccess: true, req } as const, [found] = (await req.payload.find({ ...all, collection: "invitations", limit: 1, where: { and: [{ tokenHash: { equals: hashOf(token) } }, { brand: { exists: true } }, waitingNow()] } })).docs
  if (!found) return null
  const by = await req.payload.findByID({ ...all, collection: "staff", id: idOf(found.by) as number, disableErrors: true }), brand = await req.payload.findByID({ ...all, collection: "brands", id: idOf(found.brand) as number, disableErrors: true })
  return by?.platform && brand?.opens && brand.status === "active" ? { id: found.id, by: by.name, brand } : refuse(GONE, 410)
}
/** A link for the person who opens a company's shops. Only inside `together`, which gives `user`; joining.ts makes one with its yes. */
export async function linkToOpen(req: PayloadRequest, user: unknown, brand: unknown, name: unknown) {
  if (!isOwner(user)) refuse("Only the platform owner approves who opens shops")
  const token = randomBytes(32).toString("base64url"), expiresAt = new Date(Date.now() + DAYS * 86_400_000).toISOString()
  const of = Number.isSafeInteger(brand) ? await req.payload.findByID({ collection: "brands", id: brand as number, depth: 0, overrideAccess: true, disableErrors: true, req }) : null
  if (!of?.opens || of.status !== "active") return refuse("This company isn't approved to open shops", 400)
  await req.payload.create({ collection: "invitations", data: { tokenHash: hashOf(token), role: "owner", shops: [], brand: of.id, note: typeof name === "string" ? name.trim().slice(0, 80) || null : null, by: req.user!.id as number, expiresAt }, overrideAccess: true, req })
  await note(req, { brand: of.id, what: "invited", words: `Invited somebody to open shops of ${of.name}` })
  return { link: `${process.env.DASHBOARD_ORIGIN}/invitation#${token}`, expiresAt }
}
const inviteOpener: Endpoint = { path: "/people/invite-opener", method: "post", handler: async (req) => {
  const { brand, note: name } = await sent(req)
  return answer(await together(req, (user) => linkToOpen(req, user, brand, name)))
} }

/** The invitation of this link, if it can still be used. Whoever wrote it must still be allowed to give this role in every shop of it, as the role is now. */
async function invitationOf(req: PayloadRequest, token: unknown) {
  if (typeof token !== "string" || !TOKEN.test(token)) return refuse(GONE, 410)
  const all = { depth: 0, overrideAccess: true, req } as const
  const [found] = (await req.payload.find({ ...all, collection: "invitations", limit: 1, where: { and: [{ tokenHash: { equals: hashOf(token) } }, waitingNow()] } })).docs
  const by = found?.by && await req.payload.findByID({ ...all, collection: "staff", id: idOf(found.by) as number, disableErrors: true })
  if (!found || !by) return refuse(GONE, 410)
  const inviter = await withRights(req.payload, by, req), shops = (found.shops ?? []).map((s) => idOf(s) as number), roles = await chosen(req, shops, found.role, found.custom)
  if (found.until && Date.parse(found.until) <= Date.now()) return refuse(GONE, 410)
  if (!shops.length || !roles?.every((r, i) => mayGive(inviter, shops[i], r) && lasts(inviter, shops[i], found.until))) return refuse("The person who invited you may not invite people to this shop any more. Ask for a new invitation.", 410)
  return { id: found.id, role: found.role as Row["role"], custom: idOf(found.custom) as number | undefined ?? null, roles, shops, by: by.name, until: found.until ?? null }
}

const invite: Endpoint = { path: "/people/invite", method: "post", handler: async (req) => {
  const { role, custom, shops, note: name, until: day } = await sent(req)
  if (role !== "custom" && !ROLES.includes(role as Role)) refuse("Choose what the person may do", 400)
  const ids = [...new Set(Array.isArray(shops) ? shops : [])] as number[]
  if (!ids.length || ids.length > 100 || !ids.every((x) => Number.isSafeInteger(x))) refuse("Choose at least one shop", 400)
  if (!ids.every((s) => may(req.user, s, "staff.manage"))) refuse("You can invite people only to shops where you look after the staff")
  const rooms = await Promise.all(ids.map((s) => roomFor(req, s, "people")))
  const token = randomBytes(32).toString("base64url"), expiresAt = new Date(Date.now() + DAYS * 86_400_000).toISOString()
  await together(req, async (user) => {
    if (!user || !ids.every((s) => may(user, s, "staff.manage"))) refuse("You can invite people only to shops where you look after the staff")
    const { totalDocs: known } = await req.payload.count({ collection: "shops", where: { id: { in: ids } }, overrideAccess: true, req })
    if (known !== ids.length) refuse("One of these shops doesn't exist", 400)
    const roles = await chosen(req, ids, role, custom)
    if (!roles) return refuse(ids.length > 1 ? "A role that one shop made can be given in that shop only" : "There is no such role in this shop", 400)
    if (!ids.every((s, i) => mayGive(user, s, roles[i]!))) refuse(role === "owner" ? "Only an owner can make somebody else an owner" : MORE)
    for (const [i, s] of ids.entries()) rooms[i]!(await working(req, s))
    const until = lastDay(day, roles as Known[])
    if (!ids.every((s) => lasts(user, s, until))) refuse(LONGER)
    const { totalDocs: open } = await req.payload.count({ collection: "invitations", where: { and: [{ by: { equals: req.user!.id } }, waitingNow()] }, overrideAccess: true, req })
    if (open >= MOST_OPEN) refuse(`You already have ${MOST_OPEN} invitations that nobody has used. Withdraw some first.`, 429)
    await req.payload.create({ collection: "invitations", data: { tokenHash: hashOf(token), role: role as Role, custom: role === "custom" ? custom as number : null, shops: ids, note: typeof name === "string" ? name.trim().slice(0, 80) || null : null, until, by: req.user!.id as number, expiresAt }, overrideAccess: true, req })
    for (const [i, shop] of ids.entries()) await note(req, { shop, what: "invited", words: `Invited somebody as ${called(roles[i]!)}${until ? `, until ${dayOf(until)}` : ""}` })
  })
  return answer({ link: `${process.env.DASHBOARD_ORIGIN}/invitation#${token}`, expiresAt })
} }

const withdraw: Endpoint = { path: "/people/withdraw", method: "post", handler: async (req) => {
  const { id } = await sent(req)
  await together(req, async (user) => {
    const found = Number.isSafeInteger(id) ? (await req.payload.find({ collection: "invitations", where: { and: [{ id: { equals: id } }, waitingNow()] }, limit: 1, depth: 0, overrideAccess: true, req })).docs[0] : undefined
    const shops = found?.shops ?? []
    // One that names no shop is a company's, and only the platform owner's to take back.
    if (!found || !(shops.length ? shops.every((s) => may(user, s, "staff.manage")) : isOwner(user))) return refuse("There is no such open invitation in your shops", 404)
    const made = await madeRoles(req.payload, shops.map((s) => idOf(s)!), req)
    await req.payload.update({ collection: "invitations", id: found.id, data: { withdrawnAt: new Date().toISOString() }, overrideAccess: true, req })
    for (const shop of shops) { const role = roleIn(made, shop, found.role, found.custom); await note(req, { shop, what: "withdrawn", words: `Withdrew an invitation as ${role ? called(role) : "nothing"}` }) }
  })
  return answer({ done: true })
} }

/**
 * A change to what one person may do in one shop: another role, switched off or on, or removed.
 * Nobody does this to somebody who may do more than they, nobody gives themselves anything, and the
 * last owner stays. The person's work in other shops isn't touched and isn't told.
 */
const changing = (path: string, change: (args: { asked: Record<string, unknown>; rows: Row[]; req: PayloadRequest; user: unknown; shop: number }) => Promise<Row[]> | Row[], own = false): Endpoint => ({ path, method: "post", handler: async (req) => {
  const asked = await sent(req), { staff, shop } = asked, room = Number.isSafeInteger(shop) && may(req.user, shop, "staff.manage") ? await roomFor(req, shop as number, "people") : null
  await together(req, async (user) => {
    if (!Number.isSafeInteger(staff) || !Number.isSafeInteger(shop) || !may(user, shop, "staff.manage")) refuse("You can change people only in shops where you look after the staff")
    const here = await worksIn(req.payload, shop as number, req), them = here.find((p) => p.id === staff)
    if (!them) return refuse("This person doesn't work in this shop", 404)
    const made = await madeRoles(req.payload, [shop as number], req), rows = rowsIn(them, shop as number)
    if (!own && !isOwner(user) && them.id === req.user?.id) refuse("Somebody else has to change your own access")
    if (them.id !== req.user?.id && !rows.every((r) => { const role = roleIn(made, shop, r.role, r.custom); return !role || mayGive(user, shop, role) })) refuse("This person may do more here than you. Ask an owner.")
    const now = await change({ asked, rows, req, user, shop: shop as number }), owner = (p: Row[]) => p.some((r) => r.role === "owner" && works(r))
    if (!isOwner(user) && owner(rows) && !owner(now) && !here.some((p) => p.id !== staff && owner(rowsIn(p, shop as number)))) refuse("This is the shop's last owner. Make somebody else an owner first.", 409)
    // Whoever is switched on again, or gets a new last day, takes a place in the plan again.
    if (!rows.some(works) && now.some(works)) room?.(await working(req, shop as number))
    await req.payload.update({ collection: "staff", id: them.id, data: { shops: [...(them.shops ?? []).filter((s) => idOf(s.shop) !== shop), ...now] as Stored }, depth: 0, overrideAccess: true, req })
  })
  return answer({ done: true })
} })
const remove = changing("/people/remove", () => [], true)
const turn = changing("/people/switch", ({ asked: { off }, rows }) => (typeof off === "boolean" ? rows.map((r) => ({ ...r, off })) : refuse("Say whether the person is switched off", 400)))
const role = changing("/people/role", async ({ asked: { roles, until: day }, rows, req, user, shop }) => {
  const list = Array.isArray(roles) ? roles as { role?: unknown; custom?: unknown }[] : []
  if (!list.length || list.length > 10) refuse("Choose at least one role. To end somebody's access, remove them.", 400)
  const made = await madeRoles(req.payload, [shop], req), now = new Map<string, Row>(), known: Known[] = []
  for (const x of list) {
    const one = roleIn(made, shop, x?.role, x?.custom)
    if (!one) return refuse("There is no such role in this shop", 400)
    if (!mayGive(user, shop, one)) refuse(one.role === "owner" ? "Only an owner can make somebody else an owner" : MORE)
    known.push(one)
  }
  // A page that says nothing about the last day leaves it as it was.
  const until = day === undefined && !known.some((r) => r.role === "owner") ? lastEnd(rows) : lastDay(day, known)
  if (!lasts(user, shop, until)) refuse(LONGER)
  // Whoever is switched off stays so with the new role.
  for (const r of known) now.set(nameOf(r), { shop, role: r.role, custom: r.custom, off: rows.every((x) => x.off), until })
  return [...now.values()]
})

/** What the link offers, for the page to show. Whoever has the link may read this much. */
const look: Endpoint = { path: "/invitation/look", method: "post", handler: async (req) => {
  const { token } = await sent(req), session = await sessionOf(req.headers), opener = await openerOf(req, token), person = session.state === "active" ? session.person.name ?? session.person.email ?? session.person.id : null
  if (opener) return answer({ role: "Opens its shops", may: ["You open new shops of this company, and own each of them."], by: opener.by, until: null, shops: [opener.brand.name], session: session.state, person })
  const found = await invitationOf(req, token)
  const { docs } = await req.payload.find({ collection: "shops", where: { id: { in: found.shops } }, draft: true, depth: 0, pagination: false, select: { name: true, called: true, key: true }, overrideAccess: true })
  const plain = !(await marketsAmong(docs.map((s) => s.key))).length
  // The words of the ready-made role, or the list when a shop has its own version.
  const ready = found.role !== "custom" && found.roles.every((r) => !r.changed), may = [...new Set(found.roles.flatMap((r) => r.may))].filter((p) => !plain || !(OF_SELLERS as readonly Permission[]).includes(p))
  return answer({ role: found.roles[0]!.name, may: ready ? [READY[found.role as Role].say] : may.map((p) => PERMISSIONS[p][1]), by: found.by, until: found.until, shops: forStaff(docs).map((s) => s.name), session: session.state, person })
} }

/**
 * The only thing a signed-in person who isn't staff can do here. `req.user` is empty for them, so who
 * they are comes from AccessLobby's session, and what they may become only from the invitation.
 */
const accept: Endpoint = { path: "/invitation/accept", method: "post", handler: async (req) => {
  const { token } = await sent(req), session = await sessionOf(req.headers)
  if (session.state === "unavailable") refuse("We can't check your sign-in right now. Please try again in a minute.", 503)
  if (session.state !== "active") return refuse("Sign in first", 401)
  const { person } = session, invited = typeof token === "string" && TOKEN.test(token) ? (await req.payload.find({ collection: "invitations", limit: 1, depth: 0, overrideAccess: true, where: { and: [{ tokenHash: { equals: hashOf(token) } }, waitingNow()] } })).docs[0] : undefined
  const rooms = new Map(await Promise.all((invited?.shops ?? []).map(async (s) => [idOf(s) as number, await roomFor(req, idOf(s) as number, "people")] as const)))
  await together(req, async () => {
    const opener = await openerOf(req, token), all = { collection: "staff", depth: 0, overrideAccess: true, req } as const
    if (opener) {
      const { brand } = opener, [known] = (await req.payload.find({ ...all, where: { person: { equals: person.id } }, limit: 1 })).docs, openers = (brand.openers ?? []).map((x) => idOf(x) as number)
      if (known && openers.includes(known.id)) refuse("You already have this access. The invitation is still good for somebody else.", 409)
      const name = known?.name ?? person.name ?? "New colleague"
      req.context.actor = { name }; req.context.invitedBy = opener.by
      const me = known ?? await req.payload.create({ ...all, data: { person: person.id, name, email: person.email ?? undefined, platform: false, shops: [] } })
      await req.payload.update({ collection: "brands", id: brand.id, data: { openers: [...openers, me.id] }, depth: 0, overrideAccess: true, req })
      await req.payload.update({ collection: "invitations", id: opener.id, data: { usedAt: new Date().toISOString(), usedBy: me.id }, overrideAccess: true, req })
      return note(req, { brand: brand.id, what: "staff", words: `${name} now opens shops of ${brand.name}, invited by ${opener.by}` })
    }
    const found = await invitationOf(req, token)
    const [had] = (await req.payload.find({ ...all, where: { person: { equals: person.id } }, limit: 1 })).docs, rows = (had?.shops ?? []) as Row[]
    // Said before the link is used up, so that it still works for the person it was meant for.
    const made = await madeRoles(req.payload, found.shops, req), wanted = new Map(found.shops.map((s, i) => [s, found.roles[i]!]))
    const has = (r: Row) => roleIn(made, r.shop, r.role, r.custom), at = (r: Row) => wanted.get(idOf(r.shop) as number)
    // Somebody who was switched off doesn't come back by a link that was meant for another.
    if (rows.some((r) => r.off && at(r))) refuse("You were switched off in this shop. Ask the person who runs it to switch you on again.", 409)
    const end = (r: { until?: string | null }) => (r.until ? Date.parse(r.until) : Infinity)
    const missing = found.shops.filter((shop) => !rows.some((r) => idOf(r.shop) === shop && works(r) && end(r) >= end(found) && has(r) && holds(has(r)!, wanted.get(shop)!)))
    if (had?.platform || !missing.length) return refuse("You already have this access. The invitation is still good for somebody else.", 409)
    for (const s of missing) if (!rows.some((r) => idOf(r.shop) === s && works(r))) rooms.get(s)?.(await working(req, s))
    // What the new role makes needless goes: a line that is over, and one that gives no more and lasts no longer.
    const kept = rows.filter((r) => { const had = has(r); return !(missing.includes(idOf(r.shop) as number) && (!had || !works(r) || (holds(at(r)!, had) && end(r) <= end(found)))) })
    const shops = [...kept, ...missing.map((shop) => ({ shop, role: found.role, custom: found.custom, until: found.until }))] as Stored
    const name = had?.name ?? person.name ?? "New colleague"
    req.context.actor = { name }; req.context.invitedBy = found.by
    const staff = had ? await req.payload.update({ ...all, id: had.id, data: { shops } }) : await req.payload.create({ ...all, data: { person: person.id, name, email: person.email ?? undefined, platform: false, shops } })
    await req.payload.update({ collection: "invitations", id: found.id, data: { usedAt: new Date().toISOString(), usedBy: staff.id }, overrideAccess: true, req })
  })
  return answer({ done: true })
} }
export const peopleEndpoints = [invite, inviteOpener, withdraw, remove, turn, role, look, accept]

type Worker = { id: number; name: string; shops?: Row[] | null }
export const rowsIn = (p: { shops?: Row[] | null }, shop: Id) => (p.shops ?? []).filter((s) => idOf(s.shop) === shop)
/** Everybody with a role in this shop. Platform owners need none, and brands aren't told who they are. */
export const worksIn = async (payload: Payload, shop: number, req?: PayloadRequest): Promise<Worker[]> =>
  (await payload.find({ collection: "staff", where: { and: [{ "shops.shop": { equals: shop } }, { platform: { not_equals: true } }] }, sort: "name", depth: 0, pagination: false, overrideAccess: true, req })).docs as Worker[]
/** How many have access to this shop now. */
const working = async (req: PayloadRequest, shop: number) => (await worksIn(req.payload, shop, req)).filter((p) => rowsIn(p, shop).some(works)).length
/** For the page: one shop's people, roles and open invitations, with nothing about other shops of the same people. */
export async function peopleOf(payload: Payload, user: unknown, shop: number) {
  if (!sees(user, shop, "staff.manage")) return refuse("You don't look after the staff of this shop")
  const made = await madeRoles(payload, [shop]), last = await lastDid(payload, shop)
  const staff = (await worksIn(payload, shop)).map((p) => {
    const rows = rowsIn(p, shop), roles = rows.flatMap((r) => roleIn(made, shop, r.role, r.custom) ?? [])
    return { id: p.id, name: p.name, off: rows.every((r) => r.off), until: lastEnd(rows), over: !rows.every((r) => r.off) && !rows.some(works), last: last.get(p.id) ?? null,
      roles: roles.map(({ role, custom, name, may }) => ({ role, custom, name, may })), mine: roles.every((r) => mayGive(user, shop, r)) }
  })
  const open = (await payload.find({ collection: "invitations", where: { and: [{ shops: { in: [shop] } }, waitingNow()] }, sort: "-createdAt", depth: 0, pagination: false, overrideAccess: true })).docs
  // One that also names a shop where this person doesn't look after the staff belongs to somebody else.
  return { staff, roles: rolesFor(made, shop).map((r) => ({ ...r, give: mayGive(user, shop, r) })),
    invitations: open.filter((i) => (i.shops ?? []).every((s) => sees(user, s, "staff.manage"))).map((i) => ({ id: i.id, role: roleIn(made, shop, i.role, i.custom)?.name ?? "Nothing", note: i.note ?? null, until: i.until ?? null, expiresAt: i.expiresAt, shops: (i.shops ?? []).length })) }
}
