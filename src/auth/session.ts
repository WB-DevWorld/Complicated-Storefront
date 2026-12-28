import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { cache } from "react"
import type { Storefront } from "@/lib/config"
import { signInOf } from "@/lib/door"
import type { place } from "@/lib/page"
import type { Session } from "./kit/index.mjs"
import { cameDirectly, knownBrowser, sessionCookie, sessionFrom } from "./service"

type Where = ReturnType<typeof place>

/**
 * Who is signed in to this shop. `unavailable` means AccessLobby could not be asked: say "try
 * again", never "signed out" and never "no access". Reading it makes a page personal, so call it
 * only on pages that are never cached.
 */
export const session = cache(async (shop: Storefront): Promise<Session> => {
  const auth = signInOf(shop)
  return auth ? sessionFrom(shop, auth, (await cookies()).get(sessionCookie(shop))?.value) : { state: "signed-out" }
})

/** Whether this person proved at this shop itself who they are. Otherwise they came along with a sign-in from elsewhere. */
export async function signedInHere(shop: Storefront, personId: string) {
  const jar = await cookies()
  return cameDirectly(shop, personId, (name) => jar.get(name)?.value)
}

/** For a page that belongs to a person. `path` is the page itself, so signing in comes back to it. */
export async function signedIn(w: Where, path: string) {
  const s = await session(w.shop)
  if (s.state !== "signed-out") return s
  const jar = await cookies()
  // A sign-in lasts about 15 minutes here. Whoever was signed in before is brought back, normally without a password.
  if (knownBrowser(w.shop, (name) => jar.has(name))) redirect(signInUrl(w, path))
  redirect(`${w.url}/account/sign-in?returnTo=${encodeURIComponent(path)}`)
}
export const signInUrl = (w: Where, path: string) => `${w.shop.publicOrigin}${signInPath(w, path)}`
export const signInPath = (w: Where, path: string, create = false, fresh = false) => `${w.shop.publicPath}/account/sign-in?${new URLSearchParams({ returnTo: path, ...(create ? { create: "1" } : {}), ...(fresh ? { fresh: "1" } : {}) })}`
