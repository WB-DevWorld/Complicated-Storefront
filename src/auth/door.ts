import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto"
import { publicBase, storefront, type Storefront } from "@/lib/config"
import { businessOf, door, doorSecret, mustAsk, usesDoor } from "@/lib/door"
import { firstUse } from "@/lib/first-use"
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
 *
 * A shop of an outside company, or at an address that isn't the platform's, may have somebody else's server in front of
 * it: whoever holds a domain decides where it points. That server sees what the browser sends there. So the door asks
 * the person first, on its own page, where nobody else can press the button. Without a yes there is no pass.
 */
const ASK = 300, PASS = 120, OUT = 1800
/** How long the door's question waits for an answer, and how long a yes holds in this browser. */
const THINK = 600, YES = 180 * 86400
/** As long as the kit's own: a new customer leaves to open an email. */
const UNDER_WAY = 1800
/** Sign-ins that one browser may have under way, in several tabs. The oldest make room. */
const TABS = 4

const mac = (text: string) => createHmac("sha256", doorSecret()).update(text).digest("base64url")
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
/** The sign-in in a pass, for the browser that holds the other half, and only the first time. */
export async function openPass(shop: Storefront, pass: string | null, kept: string) {
  const says = read<{ session: string; shown: string }>(`pass|${shop.id}`, pass, PASS)
  if (!says || !kept || !same(says.shown, half(kept))) return null
  return await firstUse(pass!, PASS + 10, process.env.SIGN_IN_DOOR_MARKS || undefined) ? says.session : null
}
/** The kit locks a sign-in for the door. This mark binds it to one shop, so that it can't be carried to another. */
export const bind = (shop: Storefront, session: string) => `${session}~${mac(`door|session|${shop.id}|${session}`)}`
export function unbind(shop: Storefront, cookie: string | undefined) {
  const [session = "", mark = "", ...more] = (cookie ?? "").split("~")
  return !more.length && session && same(mark, mac(`door|session|${shop.id}|${session}`)) ? session : undefined
}

let kept: { settings: string; made: AccessLobby } | undefined
export function doorKit() {
  const set = door()!, settings = JSON.stringify([set, process.env.SIGN_IN_DOOR_KEY, mac("kit")]), { origin, pathname } = new URL(set.address), path = pathname.replace(/\/$/, "")
  if (kept?.settings === settings) return kept.made
  const made = createAccessLobby({
    issuer: set.issuer, api: set.api, website: set.website, clientId: set.clientId, organization: set.organizations, origin,
    cookieSecret: createHmac("sha256", doorSecret()).update("accesslobby|door").digest("hex"),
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
const safe = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
/** `to`: the websites that a button here may lead over. A browser checks each one on the way. */
const page = (status: number, lang: string, title: string, main: string, to: string[] = [], cookies: string[] = []) => {
  const headers = new Headers({ "content-type": "text/html; charset=utf-8", "cache-control": "no-store",
    // Not "no-referrer": with that a browser also hides from our own form's receiver where the form came from.
    "referrer-policy": "same-origin", "x-robots-tag": "noindex",
    "content-security-policy": `default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action ${to.length ? ["'self'", ...to].join(" ") : "'none'"}; frame-ancestors 'none'` })
  for (const c of cookies) headers.append("set-cookie", c)
  return new Response(`<!doctype html><html lang="${lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title>
<style>:root{color-scheme:light dark}body{font:1rem/1.6 system-ui,sans-serif;max-width:34rem;margin:12vh auto;padding:0 1.25rem}h1{font-size:1.5rem;line-height:1.3}strong{overflow-wrap:anywhere}form{display:flex;flex-wrap:wrap;gap:.75rem;margin-top:1.5rem}button{font:inherit;min-height:3rem;padding:.5rem 1.25rem;border:2px solid;border-radius:.5rem;background:none;color:inherit;cursor:pointer}button[value=yes]{background:CanvasText;border-color:CanvasText;color:Canvas}</style>
<main>${main}</main></html>`, { status, headers })
}
/** Somebody whose way back is lost. There is no shop whose colours or words this page could use. */
const lost = () => page(400, "en", "Please go back to the shop", "<h1>Please go back to the shop</h1><p>This page only passes people on, and it no longer knows which shop you came from. Open the shop again and sign in there.</p>")

const QUESTION = {
  en: { title: "Do you want to sign in there?", h: "Sign in to {shop}?", who: "You are signed in to AccessLobby as <strong>{person}</strong>.", what: "The shop <strong>{shop}</strong> at <strong>{host}</strong> is run by <strong>{business}</strong>, not by us. If you say yes, this company learns:",
    list: ["your name and your email address", "what you do in this shop while you are signed in, such as your orders and the addresses you save there"], not: "It never gets your password, and it doesn't learn which other shops you use.", yes: "Yes, sign in", no: "No, go back" },
  fr: { title: "Voulez-vous vous y connecter ?", h: "Se connecter à {shop} ?", who: "Vous êtes connecté à AccessLobby en tant que <strong>{person}</strong>.", what: "La boutique <strong>{shop}</strong>, à l’adresse <strong>{host}</strong>, est gérée par <strong>{business}</strong>, et non par nous. Si vous dites oui, cette entreprise apprend :",
    list: ["votre nom et votre adresse e-mail", "ce que vous faites dans cette boutique lorsque vous êtes connecté, comme vos commandes et les adresses que vous y enregistrez"], not: "Elle ne reçoit jamais votre mot de passe et n’apprend pas quelles autres boutiques vous utilisez.", yes: "Oui, me connecter", no: "Non, revenir" },
}
function question(shop: Storefront, place: string, person: { email: string | null; name: string | null }, waiting: string, cookies: string[]) {
  const lang = place.endsWith(".fr") ? "fr" : "en", t = QUESTION[lang], set = door()!
  const says: Record<string, string> = { shop: safe(shop.name), host: safe(new URL(shop.publicOrigin).host), business: safe(businessOf(shop)!), person: safe(person.email ?? person.name ?? "?") }
  const put = (text: string) => text.replace(/\{(\w+)\}/g, (_, k: string) => says[k]!)
  return page(200, lang, t.title, `<h1>${put(t.h)}</h1><p>${put(t.who)}</p><p>${put(t.what)}</p><ul>${t.list.map((x) => `<li>${x}</li>`).join("")}</ul><p>${t.not}</p>
<form method="post" action="${safe(set.address)}/agree"><input type="hidden" name="of" value="${waiting}"><button name="say" value="yes">${t.yes}</button><button name="say" value="no">${t.no}</button></form>`,
  // The shop may send the person here and to AccessLobby once more, for the password.
  [new URL(shop.publicOrigin).origin, new URL(set.address).origin, new URL(set.issuer).origin], cookies)
}
/** A yes holds for this person, this company and this address. When one of them changes, the door asks again. */
const agreed = (shop: Storefront, person: string) => mac(`door|yes|${shop.id}|${businessOf(shop) ?? ""}|${shop.publicOrigin}|${person}`)
/** Back to the shop's own sign-in page, which says what went wrong in its own words and language. */
function back(ask: string | null, kind: SignInErrorKind) {
  const says = read<Ask>("ask", ask, ASK + UNDER_WAY + THINK), shop = shopOf(says?.shop)
  return shop && says ? goTo(`${publicBase(shop)}/${says.place.replace(".", "/")}/account/sign-in?problem=${kind === "not_fresh" ? "ended" : kind}`) : lost()
}

const cookiesOf = (request: Request) => (request.headers.get("cookie") ?? "").split(";").map((c) => { const cut = c.indexOf("="); return [c.slice(0, cut).trim(), c.slice(cut + 1).trim()] as const })
function withCookies(to: Response, cookies: string[]) {
  for (const c of cookies) to.headers.append("set-cookie", c)
  return to
}
/** The answer to the browser, with nothing in it but what the door says itself. */
function answer(to: string, cookies: string[]) {
  const headers = new Headers({ location: to, "cache-control": "no-store", "referrer-policy": "no-referrer" })
  for (const c of cookies) headers.append("set-cookie", c)
  return new Response(null, { status: 303, headers })
}

/** The door's four addresses. `step` is what `doorStep` found. */
export async function atDoor(step: string, request: Request): Promise<Response> {
  const set = door()
  if (!set) return lost()
  const { origin, pathname } = new URL(set.address), path = pathname.replace(/\/$/, ""), secure = origin.startsWith("https:"), query = new URL(request.url).searchParams
  const service = doorKit(), name = (state: string) => `${secure ? "__Secure-" : ""}door_${state.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 16)}`
  const cookie = (of: string, value: string, maxAge: number) => `${of}=${value}; Path=${path || "/"}; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? "; Secure" : ""}`
  // The kit has a fixed name for its cookie. Here each sign-in has its own, so two tabs with two shops don't disturb each other.
  const theirs = service.sessionCookie.replace(/-session$/, "-flow"), toKit = (search: string, ask: string, flow = "") =>
    new Request(`${origin}/${search}`, { headers: { cookie: flow && `${theirs}=${flow}`, "x-ask": ask } })
  const passFor = (shop: Storefront, session: string, says: Ask) => `${publicBase(shop)}/account/callback?pass=${write(`pass|${shop.id}`, { session, shown: says.shown })}`
  const yes = (shop: Storefront) => `${secure ? "__Secure-" : ""}dooryes_${shop.id}`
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
    if (mustAsk(shop)) {
      const known = await service.sessionFrom(session)
      if (known.state !== "active" || !businessOf(shop)) return withCookies(back(ask, known.state === "active" ? "setup" : "expired"), [done])
      if (!same(cookiesOf(request).find(([n]) => n === yes(shop))?.[1] ?? "", agreed(shop, known.person.id)))
        return question(shop, says.place, known.person, mine.slice(-16), [cookie(mine, `${session}~${ask}`, THINK)])
    }
    return answer(passFor(shop, session, says), [done])
  }
  if (step === "agree") {
    // Only the door's own page: no other website, a shop's least of all, can press this button.
    if (request.headers.get("origin") !== origin) return new Response("Origin rejected", { status: 403 })
    const form = new URLSearchParams((await request.text()).slice(0, 1024)), mine = name(form.get("of") ?? ""), [session, ask] = (cookiesOf(request).find(([n]) => n === mine)?.[1] ?? "").split("~")
    const says = read<Ask>("ask", ask, ASK + UNDER_WAY + THINK), shop = shopOf(says?.shop), done = cookie(mine, "", 0), known = session ? await service.sessionFrom(session) : undefined
    if (!says || !shop || !session) return lost()
    if (form.get("say") !== "yes") return withCookies(back(ask!, "cancelled"), [done])
    if (known?.state !== "active") return withCookies(back(ask!, "expired"), [done])
    return answer(passFor(shop, session, says), [done, cookie(yes(shop), agreed(shop, known.person.id), YES)])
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
