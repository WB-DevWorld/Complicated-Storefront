import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto"
import { publicBase, secret, storefront, type Storefront } from "@/lib/config"
import { door, usesDoor } from "@/lib/door"
import { goTo } from "@/lib/page"
import { type AccessLobby, createAccessLobby, type SignInErrorKind } from "./kit/index.mjs"

/**
 * One sign-in for shops on any web domain. AccessLobby knows one address of the platform, the door, and not each shop:
 *
 *   shop  →  door  →  AccessLobby  →  door  →  shop
 *
 * A browser keeps each domain's cookies apart, so the door hands the finished sign-in over in the shop's address, as a
 * pass. A pass is of no use to anybody else: it opens in one shop, for two minutes, and only in the browser that began,
 * which alone holds the other half of what the shop asked with. The address comes from the shop's record, never from
 * the request. The door itself remembers nobody: every shop gets a sign-in of its own, which it can end alone.
 */
const ASK = 300, PASS = 120, OUT = 1800
/** As long as the kit's own: a new customer leaves to open an email. */
const UNDER_WAY = 1800
/** Sign-ins that one browser may have under way, in several tabs. The oldest make room. */
const TABS = 4

const mac = (text: string) => createHmac("sha256", secret("SESSION_SECRET")).update(text).digest("base64url")
const same = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y) }
/** A note from this app to itself, for one purpose and a short time. Anybody can read it, nobody can write one. */
export function write(purpose: string, says: object, now = Date.now()) {
  const text = Buffer.from(JSON.stringify({ ...says, at: Math.floor(now / 1000) })).toString("base64url")
  return `${text}.${mac(`door|${purpose}|${text}`)}`
}
export function read<T>(purpose: string, note: string | null | undefined, seconds: number, now = Date.now()): T | null {
  const [text = "", sign = "", ...more] = (note ?? "").split(".")
  if (more.length || !same(sign, mac(`door|${purpose}|${text}`))) return null
  const says = JSON.parse(Buffer.from(text, "base64url").toString()) as T & { at: number }, age = Math.floor(now / 1000) - says.at
  return age >= -5 && age <= seconds ? says : null
}
const half = (whole: string) => createHash("sha256").update(whole).digest("base64url")
/** The two halves of one question: the browser keeps the first, and the door sees only the second. */
export const halves = () => { const kept = randomBytes(32).toString("base64url"); return { kept, shown: half(kept) } }

type Ask = { shop: string; shown: string; /** Country and language, to come back to when it fails. */ place: string; fresh?: true; create?: true }
/** Where the shop sends the person. `fresh`: only somebody who types the password now. */
export const doorUrl = (ask: Ask) => `${door()!.address}/sign-in?ask=${write("ask", ask)}`
/** The sign-in in a pass, for the browser that holds the other half. */
export function openPass(shop: Storefront, pass: string | null, kept: string) {
  const says = read<{ session: string; shown: string }>(`pass|${shop.id}`, pass, PASS)
  return says && kept && same(says.shown, half(kept)) ? says.session : null
}
/** The kit locks a sign-in for the door. This mark binds it to one shop, so that it can't be carried to another. */
export const bind = (shop: Storefront, session: string) => `${session}~${mac(`door|session|${shop.id}|${session}`)}`
export function unbind(shop: Storefront, cookie: string | undefined) {
  const [session = "", mark = "", ...more] = (cookie ?? "").split("~")
  return !more.length && session && same(mark, mac(`door|session|${shop.id}|${session}`)) ? session : undefined
}

let kept: { settings: string; made: AccessLobby } | undefined
export function doorKit() {
  const set = door()!, settings = JSON.stringify([set, process.env.SIGN_IN_DOOR_KEY]), { origin, pathname } = new URL(set.address), path = pathname.replace(/\/$/, "")
  if (kept?.settings === settings) return kept.made
  const made = createAccessLobby({
    issuer: set.issuer, api: set.api, website: set.website, clientId: set.clientId, organization: set.organizations, origin,
    cookieSecret: createHmac("sha256", secret("SESSION_SECRET")).update("accesslobby|door").digest("hex"),
    privateKey: process.env.SIGN_IN_DOOR_KEY || undefined,
    callbackPath: `${path}/callback`, logoutUri: `${set.address}/signed-out`, signedOutPath: `${path}/signed-out`,
    // `cause` can hold private data, so it stays out of the log.
    onError: ({ kind, code, requestId }) => console.error(JSON.stringify({ event: "sign_in_failed", storefront: "door", kind, code, requestId })),
    errorPage: ({ kind }, request) => back(request.headers.get("x-ask"), kind),
  })
  kept = { settings, made }
  return made
}

const shopOf = (id: string | undefined) => { const shop = id ? storefront(id) : undefined; return shop && usesDoor(shop) ? shop : null }
/** Somebody whose way back is lost. There is no shop whose colours or words this page could use. */
const lost = () => new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Please go back to the shop</title>
<style>:root{color-scheme:light dark}body{font:1rem/1.6 system-ui,sans-serif;max-width:34rem;margin:15vh auto;padding:0 1.25rem}</style>
<main><h1>Please go back to the shop</h1><p>This page only passes people on, and it no longer knows which shop you came from. Open the shop again and sign in there.</p></main></html>`,
  { status: 400, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer", "x-robots-tag": "noindex" } })
/** Back to the shop's own sign-in page, which says what went wrong in its own words and language. */
function back(ask: string | null, kind: SignInErrorKind) {
  const says = read<Ask>("ask", ask, ASK + UNDER_WAY), shop = shopOf(says?.shop)
  return shop && says ? goTo(`${publicBase(shop)}/${says.place.replace(".", "/")}/account/sign-in?problem=${kind === "not_fresh" ? "ended" : kind}`) : lost()
}

const cookiesOf = (request: Request) => (request.headers.get("cookie") ?? "").split(";").map((c) => { const cut = c.indexOf("="); return [c.slice(0, cut).trim(), c.slice(cut + 1).trim()] as const })
/** The answer to the browser, with nothing in it but what the door says itself. */
function answer(to: string, cookies: string[]) {
  const headers = new Headers({ location: to, "cache-control": "no-store", "referrer-policy": "no-referrer" })
  for (const c of cookies) headers.append("set-cookie", c)
  return new Response(null, { status: 303, headers })
}

/** The door's three addresses. `step` is what `doorStep` found. */
export async function atDoor(step: string, request: Request): Promise<Response> {
  const set = door()
  if (!set) return lost()
  const { origin, pathname } = new URL(set.address), path = pathname.replace(/\/$/, ""), secure = origin.startsWith("https:"), query = new URL(request.url).searchParams
  const service = doorKit(), name = (state: string) => `${secure ? "__Secure-" : ""}door_${state.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 16)}`
  const cookie = (of: string, value: string, maxAge: number) => `${of}=${value}; Path=${path || "/"}; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? "; Secure" : ""}`
  // The kit has a fixed name for its cookie. Here each sign-in has its own, so two tabs with two shops don't disturb each other.
  const theirs = service.sessionCookie.replace(/-session$/, "-flow"), toKit = (search: string, ask: string, flow = "") =>
    new Request(`${origin}/${search}`, { headers: { cookie: flow && `${theirs}=${flow}`, "x-ask": ask } })
  const value = (from: Response, of: string) => from.headers.getSetCookie().find((c) => c.startsWith(`${of}=`))?.split(";")[0]!.slice(of.length + 1)

  if (step === "sign-in") {
    const ask = query.get("ask"), says = read<Ask>("ask", ask, ASK)
    if (!ask || !says || !shopOf(says.shop)) return back(ask, "expired")
    const away = await service.signIn(toKit(`?${new URLSearchParams({ ...(says.create ? { create: "1" } : {}), ...(says.fresh ? { fresh: "1" } : {}) })}`, ask))
    const flow = value(away, theirs), to = away.headers.get("location") ?? "", state = flow && new URL(to).searchParams.get("state")
    if (!state) return away
    const others = cookiesOf(request).map(([n]) => n).filter((n) => /^(__Secure-)?door_/.test(n))
    return answer(to, [...others.slice(0, Math.max(0, others.length - TABS + 1)).map((n) => cookie(n, "", 0)), cookie(name(state), `${flow}~${ask}`, UNDER_WAY)])
  }
  if (step === "callback") {
    const mine = name(query.get("state") ?? ""), [flow, ask] = (cookiesOf(request).find(([n]) => n === mine)?.[1] ?? "").split("~")
    if (!flow || !ask) return lost()
    const came = await service.callback(toKit(new URL(request.url).search, ask, flow)), session = value(came, service.sessionCookie)
    const says = read<Ask>("ask", ask, ASK + UNDER_WAY), shop = shopOf(says?.shop), done = cookie(mine, "", 0)
    if (!session) return answer(came.headers.get("location") ?? publicBase(shop!), [done])
    if (!says || !shop) return lost()
    return answer(`${publicBase(shop)}/account/callback?pass=${write(`pass|${shop.id}`, { session, shown: says.shown })}`, [done])
  }
  // Signed out everywhere, at AccessLobby. It gives back what the shop sent along.
  const shop = shopOf(read<{ shop: string }>("out", query.get("state"), OUT)?.shop)
  return shop ? goTo(`${publicBase(shop)}/account/signed-out`) : lost()
}

/** Signs out of one shop, or with `everywhere=1` of AccessLobby too. The shop has checked where the form came from. */
export async function outOfDoor(shop: Storefront, session: string | undefined, body: string, place: string) {
  const set = door()!, service = doorKit()
  const left = await service.signOut(new Request(`${set.address}/sign-out`, { method: "POST", body, headers: { origin: new URL(set.address).origin, cookie: session ? `${service.sessionCookie}=${session}` : "", "x-ask": write("ask", { shop: shop.id, shown: "", place }) } }))
  const to = left.headers.get("location") ?? "", ends = to.startsWith(new URL(set.issuer).origin)
  if (to === `${set.address}/signed-out`) return `${publicBase(shop)}/account/signed-out`
  if (!ends) return to
  const target = new URL(to)
  target.searchParams.set("state", write("out", { shop: shop.id }))
  return target.href
}
