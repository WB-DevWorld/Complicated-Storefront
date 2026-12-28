import type { AuthStrategy, Payload, PayloadRequest } from "payload"
import { type AccessLobby, createAccessLobby, type SignInError } from "@/auth/kit/index.mjs"
import type { Who } from "./backend"
import { withRights } from "./rights"
import { signInFailed } from "@/lib/trouble"

/**
 * Staff sign in with AccessLobby. Signing in gives no access by itself: a person gets in only when
 * the platform owner has added their AccessLobby number to Staff, or they accepted an invitation
 * (people.ts), which adds it. There is no password and no other way in.
 */
const { env } = process
const needed = ["DASHBOARD_ORIGIN", "DASHBOARD_SECRET", "ACCESSLOBBY_ISSUER", "ACCESSLOBBY_API", "ACCESSLOBBY_CLIENT_ID"] as const
export const missing = () => needed.filter((n) => !env[n])

/** AccessLobby can also be told to let in only people the owner approved. Then a stranger stops here, before our own Staff list. */
const refused = ({ kind, title, detail, status, requestId }: SignInError) => new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title>
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:32rem;margin:15vh auto;padding:0 1rem}</style><main><h1>${title}</h1><p>${kind === "denied"
  ? "AccessLobby knows you, but you are not approved for this dashboard. Ask the platform owner to approve you in AccessLobby and to add you under Staff. If you have more than one AccessLobby account, check that you used the right one."
  : detail}</p>${requestId ? `<p>Request number: <code>${requestId}</code></p>` : ""}<p><a href="/admin/login">Back to sign-in</a></p></main></html>`,
  { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer" } })

// One for the whole server: it remembers which sessions have ended, and Next.js bundles each route apart.
const shared = globalThis as { __accesslobby?: AccessLobby }
export function kit(): AccessLobby | null {
  if (missing().length) return null
  return (shared.__accesslobby ??= createAccessLobby({
    issuer: env.ACCESSLOBBY_ISSUER!, api: env.ACCESSLOBBY_API!, clientId: env.ACCESSLOBBY_CLIENT_ID!, privateKey: env.ACCESSLOBBY_PRIVATE_KEY || undefined,
    origin: env.DASHBOARD_ORIGIN!, cookieSecret: env.DASHBOARD_SECRET!, signedOutPath: "/admin/login", errorPage: refused,
    // `cause` can hold private data, so it stays out of the log.
    onError: ({ kind, code, requestId }) => { signInFailed(kind); console.error(JSON.stringify({ event: "sign_in_failed", kind, code, requestId })) },
  }))
}
export const sessionOf = async (headers: Headers) => (await kit()?.session(new Request("http://dashboard.invalid", { headers: { cookie: headers.get("cookie") ?? "" } }))) ?? { state: "signed-out" as const }
/** The signed-in person, for the back end: also somebody who isn't staff, such as a business that opens its first store. */
export async function whoAsks(headers: Headers): Promise<Who | null> {
  const session = await sessionOf(headers)
  // The kit doesn't pass on yet whether there was a second step.
  return session.state === "active" ? { id: session.person.id.toLowerCase(), provenAt: session.signedInAt, second: "unknown" } : null
}

/** For what a page of ours sends. The browser always names the page a POST comes from, so one without a name is refused too. */
export const fromOurPage = (headers: Headers) => headers.get("origin") === env.DASHBOARD_ORIGIN && fromHere(headers)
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
    return { user: staff ? { ...await withRights(payload, staff), collection: "staff" } : null }
  },
}
