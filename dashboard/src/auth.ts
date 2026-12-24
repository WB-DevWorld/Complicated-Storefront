import type { AuthStrategy, Payload } from "payload"
import { type AccessLobby, createAccessLobby } from "@/auth/kit/index.mjs"

/**
 * Staff sign in with AccessLobby. Signing in gives no access by itself: a person gets in only when
 * the owner has added their AccessLobby number to Staff. There is no password and no other way in.
 */
const { env } = process
const needed = ["DASHBOARD_ORIGIN", "DASHBOARD_SECRET", "ACCESSLOBBY_ISSUER", "ACCESSLOBBY_API", "ACCESSLOBBY_CLIENT_ID"] as const
export const missing = () => needed.filter((n) => !env[n])

// One for the whole server: it remembers which sessions have ended, and Next.js bundles each route apart.
const shared = globalThis as { __accesslobby?: AccessLobby }
export function kit(): AccessLobby | null {
  if (missing().length) return null
  return (shared.__accesslobby ??= createAccessLobby({
    issuer: env.ACCESSLOBBY_ISSUER!, api: env.ACCESSLOBBY_API!, clientId: env.ACCESSLOBBY_CLIENT_ID!, privateKey: env.ACCESSLOBBY_PRIVATE_KEY || undefined,
    origin: env.DASHBOARD_ORIGIN!, cookieSecret: env.DASHBOARD_SECRET!, signedOutPath: "/admin/login",
    // `cause` can hold private data, so it stays out of the log.
    onError: ({ kind, code, requestId }) => console.error(JSON.stringify({ event: "sign_in_failed", kind, code, requestId })),
  }))
}
export const sessionOf = async (headers: Headers) => (await kit()?.session(new Request("http://dashboard.invalid", { headers: { cookie: headers.get("cookie") ?? "" } }))) ?? { state: "signed-out" as const }

/** Another website, even one on the same domain, can't make a signed-in person's browser do things here. */
export function fromHere(headers: Headers) {
  const origin = headers.get("origin"), site = headers.get("sec-fetch-site")
  if (origin && origin !== env.DASHBOARD_ORIGIN) return false
  return !site || site === "same-origin" || site === "none" || headers.get("sec-fetch-mode") === "navigate"
}
async function staffOf(payload: Payload, person: { id: string; name: string | null; email: string | null }) {
  const found = (await payload.find({ collection: "staff", where: { person: { equals: person.id } }, limit: 1, depth: 0, overrideAccess: true })).docs[0]
  if (found || person.id !== env.OWNER_PERSON_ID?.toLowerCase()) return found
  // The first person in: named on the server, so nobody can become the owner from a web page.
  return payload.create({ collection: "staff", data: { person: person.id, name: person.name ?? "Owner", email: person.email ?? undefined, platform: true }, overrideAccess: true })
}
export const strategy: AuthStrategy = {
  name: "accesslobby",
  authenticate: async ({ headers, payload }) => {
    if (!fromHere(headers)) return { user: null }
    const session = await sessionOf(headers)
    if (session.state !== "active") return { user: null }
    const staff = await staffOf(payload, session.person)
    return { user: staff ? { ...staff, collection: "staff" } : null }
  },
}
