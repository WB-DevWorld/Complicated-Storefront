import { AsyncLocalStorage } from "node:async_hooks"
import { createHmac, timingSafeEqual } from "node:crypto"
import { decodeJwt } from "jose"
import { secret, publicBase, type Storefront } from "@/lib/config"
import { goTo } from "@/lib/page"
import { createAccessLobby, type AccessLobby, type SignInErrorKind } from "./kit/index.mjs"
import { anyPlace, placeOf, returnPath } from "./place"

/**
 * AccessLobby's kit gives its cookies fixed names and the whole host name. A shop can share its
 * host name with another website and with other shops, so here each cookie is renamed for the shop
 * and limited to the shop's path. The kit itself is unchanged.
 */
export type SignIn = NonNullable<Storefront["signIn"]>

/**
 * When the person last typed a password or used a passkey, from the token that the kit is checking.
 * The kit doesn't pass it on, so its request is listened to. It counts only once the kit has
 * accepted the sign-in.
 */
const listening = new AsyncLocalStorage<{ provedAt?: number }>()
const listen: typeof fetch = async (...asked) => {
  const answer = await fetch(...asked), heard = listening.getStore()
  if (heard && answer.ok) {
    const token = ((await answer.clone().json().catch(() => null)) as { id_token?: unknown } | null)?.id_token
    if (typeof token === "string") try { heard.provedAt = decodeJwt<{ auth_time?: number }>(token).auth_time } catch { /* The kit refuses it. */ }
  }
  return answer
}

const services = new Map<string, { settings: string; made: AccessLobby }>()

function kit(shop: Storefront, auth: SignIn) {
  // The shop's record can change while the app runs: then its kit is made again.
  const settings = JSON.stringify([shop.publicOrigin, shop.publicPath, auth, auth.privateKeyEnv && shop.keys[auth.privateKeyEnv]])
  const had = services.get(shop.id)
  if (had?.settings === settings) return had.made
  const made = createAccessLobby({
    issuer: auth.issuer, api: auth.api, clientId: auth.clientId, origin: shop.publicOrigin,
    cookieSecret: createHmac("sha256", secret("SESSION_SECRET")).update(`accesslobby|${shop.id}`).digest("hex"),
    privateKey: auth.privateKeyEnv ? secret(auth.privateKeyEnv, shop) : undefined,
    callbackPath: `${shop.publicPath}/account/callback`,
    logoutUri: `${publicBase(shop)}/account/signed-out`,
    signedOutPath: `${shop.publicPath}/account/signed-out`,
    organization: auth.organizations, website: auth.website, fetch: listen,
    // `cause` can hold private data, so it stays out of the log.
    onError: ({ kind, code, requestId }) => console.error(JSON.stringify({ event: "sign_in_failed", storefront: shop.id, kind, code, requestId })),
    errorPage: (error, request) => goTo(problemUrl(shop, request, error.kind)),
  })
  services.set(shop.id, { settings, made })
  return made
}

const secure = (shop: Storefront) => shop.publicOrigin.startsWith("https:")
const prefix = (shop: Storefront) => `${secure(shop) ? "__Secure-" : ""}sf_${shop.id}_`
const kitName = (shop: Storefront, name: string) => `${secure(shop) ? "__Host-" : ""}${name}`
/** The kit's names, and ours. */
const names = (shop: Storefront) => [["al-session", "signin"], ["al-flow", "signin-flow"]].map(([theirs, ours]) => [kitName(shop, theirs!), prefix(shop) + ours] as const)
export const sessionCookie = (shop: Storefront) => `${prefix(shop)}signin`
const placeCookie = (shop: Storefront) => `sf_${shop.id}_place`
const whoCookie = (shop: Storefront) => `sf_${shop.id}_who`

/** The sign-in that is under way: when it began, and whether the person was asked to prove who they are. */
const beganCookie = (shop: Storefront) => `sf_${shop.id}_began`
/** Who proved at this shop itself who they are, and didn't just come along from another one. */
const doorCookie = (shop: Storefront) => `sf_${shop.id}_door`

const cookiesOf = (request: Request) => new Map((request.headers.get("cookie") ?? "").split(";").map((c) => {
  const cut = c.indexOf("=")
  return [c.slice(0, cut).trim(), c.slice(cut + 1).trim()] as const
}))
const setCookie = (shop: Storefront, name: string, value: string, maxAge: number) =>
  `${name}=${value}; Path=${shop.publicPath || "/"}; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure(shop) ? "; Secure" : ""}`

/** The browser's request, as the kit wants to read it. */
function toKit(shop: Storefront, request: Request, search: string, body?: string) {
  const has = cookiesOf(request)
  const cookie = names(shop).flatMap(([theirs, ours]) => (has.has(ours) ? [`${theirs}=${has.get(ours)}`] : [])).join("; ")
  return new Request(`${shop.publicOrigin}/${search}`, { method: request.method, body, headers: { cookie, origin: request.headers.get("origin") ?? "", "x-place": has.get(placeCookie(shop)) ?? "" } })
}
/** The kit's answer, with its cookies kept to this shop. */
function fromKit(shop: Storefront, answer: Response, more: string[] = []) {
  const headers = new Headers(answer.headers)
  headers.delete("set-cookie")
  headers.set("cache-control", "no-store")
  for (const c of answer.headers.getSetCookie()) {
    const [theirs, ours] = names(shop).find(([name]) => c.startsWith(`${name}=`)) ?? []
    if (!theirs) throw new Error("The sign-in kit set a cookie this app does not know")
    if (!c.includes("; Path=/;")) throw new Error("The sign-in kit set a cookie in a form this app does not know")
    headers.append("set-cookie", ours + c.slice(theirs.length).replace("; Path=/;", `; Path=${shop.publicPath || "/"};`))
  }
  for (const c of more) headers.append("set-cookie", c)
  return new Response(answer.body, { status: answer.status, headers })
}

const placeFrom = (shop: Storefront, cookie: string | null | undefined) => placeOf(shop, `${shop.publicPath}/${(cookie ?? "").replace(".", "/")}`) ?? anyPlace(shop)
const problemUrl = (shop: Storefront, request: Request, kind: SignInErrorKind) => `${placeFrom(shop, request.headers.get("x-place")).url}/account/sign-in?problem=${kind}`

/** What belongs to the person who used this browser: the basket, the last order, a payment that was started. */
const personal = (shop: Storefront, request: Request) =>
  [...cookiesOf(request).keys()].filter((n) => /^(cart|order|pay)(_|$)/.test(n.startsWith(`sf_${shop.id}_`) ? n.slice(`sf_${shop.id}_`.length) : "")).map((n) => setCookie(shop, n, "", 0))
const mark = (shop: Storefront, personId: string, what = "who") => createHmac("sha256", secret("SESSION_SECRET")).update(`${what}|${shop.id}|${personId}`).digest("base64url")
const same = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y) }
/** This person signed in at this shop itself, in this browser and not long ago. */
export const cameDirectly = (shop: Storefront, personId: string, cookie: (name: string) => string | undefined) => same(cookie(doorCookie(shop)) ?? "", mark(shop, personId, "door"))
/** After leaving the shop: the next sign-in decides again. */
export const closeDoor = (shop: Storefront) => setCookie(shop, doorCookie(shop), "", 0)

const began = (shop: Storefront, at: number, asked: boolean) => { const text = `${at}.${asked ? 1 : 0}`; return `${text}.${mark(shop, text, "began")}` }
function beganAt(shop: Storefront, cookie = "") {
  const [at = "", asked = "", sign = ""] = cookie.split(".")
  return same(sign, mark(shop, `${at}.${asked}`, "began")) ? { at: Number(at), asked: asked === "1" } : null
}

export async function signIn(shop: Storefront, auth: SignIn, request: Request) {
  const query = new URL(request.url).searchParams
  const wanted = returnPath(shop, query.get("returnTo"))
  const there = wanted?.there ?? placeFrom(shop, cookiesOf(request).get(placeCookie(shop)))
  const search = `?${new URLSearchParams({ returnTo: wanted?.path ?? `${there.path}/account`, ...(query.get("create") === "1" ? { create: "1" } : {}) })}`
  const asked = toKit(shop, request, search)
  asked.headers.set("x-place", `${there.country}.${there.lang}`)
  const place = setCookie(shop, placeCookie(shop), `${there.country}.${there.lang}`, 30 * 86400)
  const answer = await kit(shop, auth).signIn(asked), to = answer.headers.get("location")
  if (!shop.access || !to?.startsWith("http") || !new URL(to).searchParams.has("client_id")) return fromKit(shop, answer, [place])
  // A shop that keeps to itself doesn't take somebody's word from another shop: whoever is new in this browser proves who they are.
  const prove = query.get("fresh") === "1" || (!shop.access.sharedSignIn && !knownBrowser(shop, (name) => cookiesOf(request).has(name)))
  // Making an account is proof enough.
  const ask = prove && query.get("create") !== "1"
  const started = setCookie(shop, beganCookie(shop), began(shop, Date.now(), ask), 600)
  if (!ask) return fromKit(shop, answer, [place, started])
  const target = new URL(to)
  target.searchParams.set("prompt", "login"); target.searchParams.set("max_age", "0")
  const headers = new Headers(answer.headers)
  headers.set("location", target.href)
  return fromKit(shop, new Response(null, { status: answer.status, headers }), [place, started])
}

export async function callback(shop: Storefront, auth: SignIn, request: Request) {
  const service = kit(shop, auth)
  const heard: { provedAt?: number } = {}
  const answer = await listening.run(heard, () => service.callback(toKit(shop, request, new URL(request.url).search)))
  const [theirs] = names(shop)[0]!
  const sealed = answer.headers.getSetCookie().find((c) => c.startsWith(`${theirs}=`))?.split(";")[0]!.slice(theirs.length + 1)
  const session = sealed ? await service.sessionFrom(sealed) : undefined
  if (session?.state !== "active") return fromKit(shop, answer)
  // Somebody else used this browser before: their basket and order are not this person's.
  const who = mark(shop, session.person.id), has = cookiesOf(request), before = has.get(whoCookie(shop))
  const cookies = [...(before && before !== who ? personal(shop, request) : []), setCookie(shop, whoCookie(shop), who, 30 * 86400)]
  if (!shop.access) return fromKit(shop, answer, cookies)
  // AccessLobby's clock and ours may differ by some seconds. That counts only for somebody who was asked for the proof.
  // Anybody else may have given their password in another shop a moment ago, and at worst answers one question more.
  const start = beganAt(shop, has.get(beganCookie(shop))), proved = Boolean(start && heard.provedAt && heard.provedAt >= start.at / 1000 - (start.asked ? 5 : 0))
  if (!shop.access.sharedSignIn && !proved && before !== who) {
    // Signed in somewhere else, and new here. Once more, with the proof. Never twice, so nobody goes round in a circle.
    if (start?.asked) return goTo(problemUrl(shop, toKit(shop, request, ""), "ended"))
    const back = new URL(answer.headers.get("location") ?? "/", shop.publicOrigin)
    return goTo(`${publicBase(shop)}/account/sign-in?${new URLSearchParams({ returnTo: back.pathname + back.search, fresh: "1" })}`)
  }
  cookies.push(setCookie(shop, beganCookie(shop), "", 0))
  if (proved) cookies.push(setCookie(shop, doorCookie(shop), mark(shop, session.person.id, "door"), 30 * 86400))
  else if (before !== who) cookies.push(closeDoor(shop))
  return fromKit(shop, answer, cookies)
}

export async function signOut(shop: Storefront, auth: SignIn, request: Request) {
  const body = (await request.text()).slice(0, 1024)
  const answer = await kit(shop, auth).signOut(toKit(shop, request, "", body))
  return fromKit(shop, answer, answer.status === 303 ? [...personal(shop, request), setCookie(shop, whoCookie(shop), "", 0), ...(shop.access ? [closeDoor(shop)] : [])] : [])
}

const placeIn = (shop: Storefront, request: Request) => placeFrom(shop, cookiesOf(request).get(placeCookie(shop)))
export const signedOut = (shop: Storefront, request: Request) => goTo(`${placeIn(shop, request).url}/account/sign-in?done=1`)
export const account = (shop: Storefront, request: Request) => goTo(`${placeIn(shop, request).url}/account`)

export const sessionFrom = (shop: Storefront, auth: SignIn, cookie: string | undefined) => kit(shop, auth).sessionFrom(cookie)
/** This browser signed in before, so AccessLobby can most likely bring the person back without a password. */
export const knownBrowser = (shop: Storefront, has: (name: string) => boolean) => has(whoCookie(shop))
