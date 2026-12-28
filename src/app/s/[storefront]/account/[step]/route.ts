import { callback, signedOut, signIn, signOut } from "@/auth/service"
import { storefront } from "@/lib/config"
import { signInOf } from "@/lib/door"

type Context = { params: Promise<{ storefront: string; step: string }> }
const nothing = () => new Response("Page not found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", "x-robots-tag": "noindex" } })

/** Addresses of the whole shop, because one of each is registered with AccessLobby. */
export async function GET(request: Request, { params }: Context) {
  const { storefront: id, step } = await params
  const shop = storefront(id), auth = shop && signInOf(shop)
  if (!shop || !auth) return nothing()
  if (step === "sign-in") return signIn(shop, auth, request)
  if (step === "callback") return callback(shop, auth, request)
  if (step === "signed-out") return signedOut(shop, request)
  return nothing()
}
export async function POST(request: Request, { params }: Context) {
  const { storefront: id, step } = await params
  const shop = storefront(id), auth = shop && signInOf(shop)
  return shop && auth && step === "sign-out" ? signOut(shop, auth, request) : nothing()
}
