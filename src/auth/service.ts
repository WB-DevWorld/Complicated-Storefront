import { createHmac, timingSafeEqual } from "node:crypto"
import { secret, publicBase, type Storefront } from "@/lib/config"
import { usesDoor } from "@/lib/door"
import { goTo } from "@/lib/page"
import type { SignIn } from "@/settings/auth"
import { bind, doorKit, doorUrl, halves, openPass, outOfDoor, unbind } from "./door"
import { createAccessLobby, type AccessLobby, type Session, type SignInErrorKind } from "./kit/index.mjs"
import { anyPlace, placeOf, returnPath } from "./place"
import { signInFailed } from "@/lib/trouble"

/**
 * AccessLobby's kit gives its cookies fixed names and the whole host name. A shop can share its
 * host name with another website and with other shops, so here each cookie is renamed for the shop
 * and limited to the shop's path. The kit itself is unchanged.
 */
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
    organization: auth.organizations, website: auth.website,
    // `cause` can hold private data, so it stays out of the log.
    onError: ({ kind, code, requestId }) => { signInFailed(kind); console.error(JSON.stringify({ event: "sign_in_failed", storefront: shop.id, kind, code, requestId })) },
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

/** The sign-in that is under way: when it began, and whether the person was asked to prove who they are. As long as the kit's own: a new customer leaves to open an email, whose link works for 30 minutes. */
const UNDER_WAY = 1800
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

/** A shop that keeps to itself doesn't take somebody's word from another shop: whoever is new in this browser proves who they are. Making an account is proof enough. */
const mustProve = (shop: Storefront, request: Request, query: URLSearchParams) => Boolean(shop.access) && query.get("create") !== "1"
  && (query.get("fresh") === "1" || (!shop.access!.sharedSignIn && !knownBrowser(shop, (name) => cookiesOf(request).has(name))))

const flowCookie = (shop: Storefront) => `${prefix(shop)}signin-flow`
/** The same for a shop whose customers sign in at the platform's door (door.ts). */
function askDoor(shop: Storefront, request: Request, path: string, there: { country: string; lang: string }, query: URLSearchParams) {
  const { kept, shown } = halves(), place = `${there.country}.${there.lang}`, prove = mustProve(shop, request, query)
  const cookies = [setCookie(shop, placeCookie(shop), place, 30 * 86400), setCookie(shop, flowCookie(shop), `${kept}.${Buffer.from(path).toString("base64url")}`, UNDER_WAY),
    ...(shop.access ? [setCookie(shop, beganCookie(shop), began(shop, Date.now(), prove), UNDER_WAY)] : [])]
  return withCookies(goTo(doorUrl({ shop: shop.id, shown, place, ...(query.get("create") === "1" ? { create: true } : {}), ...(prove ? { fresh: true } : {}) })), cookies)
}
function withCookies(answer: Response, cookies: string[]) {
  for (const c of cookies) answer.headers.append("set-cookie", c)
  return answer
}

export async function signIn(shop: Storefront, auth: SignIn, request: Request) {
  const query = new URL(request.url).searchParams
  const wanted = returnPath(shop, query.get("returnTo"))
  const there = wanted?.there ?? placeFrom(shop, cookiesOf(request).get(placeCookie(shop)))
  const search = `?${new URLSearchParams({ returnTo: wanted?.path ?? `${there.path}/account`, ...(query.get("create") === "1" ? { create: "1" } : {}) })}`
  const asked = toKit(shop, request, search)
  asked.headers.set("x-place", `${there.country}.${there.lang}`)
  if (usesDoor(shop)) return askDoor(shop, request, wanted?.path ?? `${there.path}/account`, there, query)
  const place = setCookie(shop, placeCookie(shop), `${there.country}.${there.lang}`, 30 * 86400)
  const answer = await kit(shop, auth).signIn(asked), to = answer.headers.get("location")
  if (!shop.access || !to?.startsWith("http") || !new URL(to).searchParams.has("client_id")) return fromKit(shop, answer, [place])
  const ask = mustProve(shop, request, query)
  const started = setCookie(shop, beganCookie(shop), began(shop, Date.now(), ask), UNDER_WAY)
  if (!ask) return fromKit(shop, answer, [place, started])
  const target = new URL(to)
  target.searchParams.set("prompt", "login"); target.searchParams.set("max_age", "0")
  const headers = new Headers(answer.headers)
  headers.set("location", target.href)
  return fromKit(shop, new Response(null, { status: answer.status, headers }), [place, started])
}

/** The door sent somebody back, with a pass that only this browser can use. */
async function fromDoor(shop: Storefront, request: Request) {
  const [kept = "", path = ""] = (cookiesOf(request).get(flowCookie(shop)) ?? "").split("."), session = openPass(shop, new URL(request.url).searchParams.get("pass"), kept)
  const found = session ? await doorKit().sessionFrom(session) : undefined
  // Used up, whether it fitted or not.
  const used = setCookie(shop, flowCookie(shop), "", 0)
  if (!session || found?.state !== "active") return withCookies(goTo(problemUrl(shop, toKit(shop, request, ""), found?.state === "unavailable" ? "unavailable" : "expired")), [used])
  const to = returnPath(shop, Buffer.from(path, "base64url").toString())?.path ?? `${placeFrom(shop, cookiesOf(request).get(placeCookie(shop))).path}/account`
  const lasts = Math.max(1, Math.floor((found.expiresAt.getTime() - Date.now()) / 1000))
  return settle(shop, request, found, to, (more) => withCookies(goTo(shop.publicOrigin + to), [setCookie(shop, sessionCookie(shop), bind(shop, session), lasts), used, ...more]))
}

export async function callback(shop: Storefront, auth: SignIn, request: Request) {
  if (usesDoor(shop)) return fromDoor(shop, request)
  const service = kit(shop, auth)
  const answer = await service.callback(toKit(shop, request, new URL(request.url).search))
  const [theirs] = names(shop)[0]!
  const sealed = answer.headers.getSetCookie().find((c) => c.startsWith(`${theirs}=`))?.split(";")[0]!.slice(theirs.length + 1)
  const session = sealed ? await service.sessionFrom(sealed) : undefined
  if (session?.state !== "active") return fromKit(shop, answer)
  return settle(shop, request, session, answer.headers.get("location") ?? "/", (cookies) => fromKit(shop, answer, cookies))
}

/** Somebody is signed in. What this browser held for somebody else goes, and the shop's own rules about a sign-in from elsewhere hold. */
function settle(shop: Storefront, request: Request, session: Extract<Session, { state: "active" }>, to: string, enter: (cookies: string[]) => Response) {
  // Somebody else used this browser before: their basket and order are not this person's.
  const who = mark(shop, session.person.id), has = cookiesOf(request), before = has.get(whoCookie(shop))
  const cookies = [...(before && before !== who ? personal(shop, request) : []), setCookie(shop, whoCookie(shop), who, 30 * 86400)]
  if (!shop.access) return enter(cookies)
  // AccessLobby's clock and ours may differ by some seconds. That counts only for somebody who was asked for the proof.
  // Anybody else may have given their password in another shop a moment ago, and at worst answers one question more.
  const start = beganAt(shop, has.get(beganCookie(shop))), proved = Boolean(start && session.signedInAt && session.signedInAt.getTime() >= start.at - (start.asked ? 5000 : 0))
  if (!shop.access.sharedSignIn && !proved && before !== who) {
    // Signed in somewhere else, and new here. Once more, with the proof. Never twice, so nobody goes round in a circle.
    if (start?.asked) return goTo(problemUrl(shop, toKit(shop, request, ""), "ended"))
    const back = new URL(to, shop.publicOrigin)
    return goTo(`${publicBase(shop)}/account/sign-in?${new URLSearchParams({ returnTo: back.pathname + back.search, fresh: "1" })}`)
  }
  cookies.push(setCookie(shop, beganCookie(shop), "", 0))
  if (proved) cookies.push(setCookie(shop, doorCookie(shop), mark(shop, session.person.id, "door"), 30 * 86400))
  else if (before !== who) cookies.push(closeDoor(shop))
  return enter(cookies)
}

export async function signOut(shop: Storefront, auth: SignIn, request: Request) {
  const body = (await request.text()).slice(0, 1024)
  if (usesDoor(shop)) {
    if (request.headers.get("origin") !== shop.publicOrigin) return new Response("Origin rejected", { status: 403 })
    const has = cookiesOf(request), there = placeFrom(shop, has.get(placeCookie(shop)))
    return withCookies(goTo(await outOfDoor(shop, unbind(shop, has.get(sessionCookie(shop))), body, `${there.country}.${there.lang}`)),
      [setCookie(shop, sessionCookie(shop), "", 0), ...personal(shop, request), setCookie(shop, whoCookie(shop), "", 0), ...(shop.access ? [closeDoor(shop)] : [])])
  }
  const answer = await kit(shop, auth).signOut(toKit(shop, request, "", body))
  return fromKit(shop, answer, answer.status === 303 ? [...personal(shop, request), setCookie(shop, whoCookie(shop), "", 0), ...(shop.access ? [closeDoor(shop)] : [])] : [])
}

const placeIn = (shop: Storefront, request: Request) => placeFrom(shop, cookiesOf(request).get(placeCookie(shop)))
export const signedOut = (shop: Storefront, request: Request) => goTo(`${placeIn(shop, request).url}/account/sign-in?done=1`)
export const account = (shop: Storefront, request: Request) => goTo(`${placeIn(shop, request).url}/account`)

export const sessionFrom = (shop: Storefront, auth: SignIn, cookie: string | undefined): Promise<Session> =>
  usesDoor(shop) ? doorKit().sessionFrom(unbind(shop, cookie)) : kit(shop, auth).sessionFrom(cookie)
/** This browser signed in before, so AccessLobby can most likely bring the person back without a password. */
export const knownBrowser = (shop: Storefront, has: (name: string) => boolean) => has(whoCookie(shop))
