import { APIError, type Endpoint } from "payload"
import { refuse } from "./access"
import { sessionOf, whoAsks } from "./auth"
import { Away, askBackend, backendOf, told, type Who } from "./backend"
import { PRIVATE } from "./orders"
import { NotReached } from "./part"
import { sent } from "./together"

/**
 * Who works for a business, in one of its stores or in its place as a seller (docs/architecture/BACK-END.md, "Who may
 * do what"). The back end keeps it and holds every rule. This server says only who asks, from their AccessLobby session:
 * most of them are no staff here. Off until BACKEND_PARTS names `registry`.
 */
export const businessesOn = () => (process.env.BACKEND_PARTS ?? "").split(/\s+/).includes("registry") && backendOf() !== null

type Names = { business: string; store: string | null; place: string | null }
export type Held = { person: string; name: string | null; business: string; store: string | null; place: string | null; owner: boolean; rights: string[]; lastDay: string | null }
export type Give = { owner: boolean; rights: string[] }
export type Team = { names: Names; stopped: boolean; give: Give; people: Held[]; above: Held[]; invitations: { id: number; owner: boolean; rights: string[]; lastDay: string | null; note: string | null; byName: string; expiresAt: string }[]; inside: { id: string; name: string; in: string | null }[]; /** Only for the platform's owner, at a whole business: whether it is one of their own companies. */ ours: boolean | null }
export type Mine = { platform: boolean; held: (Held & { names: Names })[] }
export type Listed = { businesses: { id: string; name: string; status: "active" | "suspended" | "closed"; owners: number; stores: { id: string; name: string }[] }[]; more: boolean }

/** The first letters of an id say what it is of. */
const KINDS = { biz: "business", sto: "store", plc: "place" } as const
export function atOf(id: unknown) {
  const kind = typeof id === "string" ? /^(biz|sto|plc)_[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.exec(id)?.[1] as keyof typeof KINDS | undefined : undefined
  return kind ? { [KINDS[kind]]: id as string } : null
}
export const idIn = (x: Pick<Held, "business" | "store" | "place">) => x.place ?? x.store ?? x.business

const AWAY = "Your businesses can't be reached right now. Try again in a few minutes, and look first whether your last change is there."
async function ask<T>(what: string, body: object, who?: Who): Promise<T> {
  try { return await askBackend<T>(`registry/${what}`, body, undefined, who) } catch (error) {
    if (!(error instanceof Away)) throw error
    if (error.words) throw new APIError(error.words, error.status, undefined, true)
    console.error(JSON.stringify({ event: "registry_away", reason: told(error) }))
    throw new NotReached(AWAY)
  }
}

/** Who asks, from their own session. `who` goes to the back end, the name is for people. */
export async function personNow(headers: Headers) {
  const session = await sessionOf(headers), who = await whoAsks(headers)
  return session.state === "active" && who ? { state: session.state, person: { who, name: session.person.name?.trim().slice(0, 300) || null } } : { state: session.state === "active" ? "signed-out" as const : session.state, person: null }
}
export type Now = NonNullable<Awaited<ReturnType<typeof personNow>>["person"]>
export const mineOf = ({ who, name }: Now) => ask<Mine>("mine", { name }, who)
/** What this person may do in one store or place now, for a page that leaves out the rest. The back end decides again each time. */
export type Here = { names: Names; stopped: boolean; may: string[]; places: { id: string; name: string }[] }
export const hereOf = ({ who }: Now, at: object) => ask<Here>("here", { at }, who)
export const teamOf = ({ who }: Now, at: object) => ask<Team>("people", { at }, who)
export const businessesFor = ({ who }: Now, find: string, page: number) => ask<Listed>("businesses", { find, page }, who)
/** Which of these shops, by their short names, belong to one of the platform owner's own companies. Any other doesn't, or isn't known. */
export const oursAmong = async (keys: string[]) => (keys.length ? (await ask<{ keys: string[] }>("ours/among", { keys })).keys : [])

/** All that these pages can press. `req.user` is empty for most who come, and never asked here. */
export const businessEndpoint: Endpoint = { path: "/business/:what", method: "post", handler: async (req) => {
  const x = await sent(req), what = req.routeParams?.what, { state, person } = await personNow(req.headers), done = (body: object) => Response.json(body, { headers: PRIVATE })
  if (!businessesOn()) refuse("There is nothing here.", 404)
  if (what === "look") return done({ ...await ask<object>("invitation/look", { token: String(x.token ?? "") }), session: state, person: person?.name ?? null })
  if (state === "unavailable") refuse("We can't check your sign-in right now. Please try again in a minute.", 503)
  if (!person) return refuse("Sign in first", 401)
  const { who, name } = person
  if (what === "accept") return done(await ask<object>("invitation/accept", { name, token: String(x.token ?? "") }, who))
  const at = atOf(x.id) ?? refuse("There is no such page, or it isn't yours", 404)
  if (what === "give") return done(await ask<object>("people/give", { at, person: x.person, holds: x.holds }, who))
  if (what === "ours" && "business" in at) { await ask("ours", { ...at, ours: x.ours }, who); return done({ done: true }) }
  if (what === "take") { await ask("people/take", { at, person: x.person === "me" ? who.id : x.person }, who); return done({ done: true }) }
  if (what === "withdraw") { await ask("people/withdraw", { at, id: x.invitation }, who); return done({ done: true }) }
  if (what === "invite") {
    const made = await ask<{ token: string; expiresAt: string }>("people/invite", { name, at, holds: x.holds, note: String(x.note ?? "") }, who)
    // The part of a link after # never reaches a server by itself, so it stands in no log.
    return done({ link: `${process.env.DASHBOARD_ORIGIN}/business/invitation#${made.token}`, expiresAt: made.expiresAt })
  }
  return refuse("Nothing we can do came with this", 404)
} }
