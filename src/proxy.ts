import { timingSafeEqual } from "node:crypto"
import { type NextRequest, NextResponse } from "next/server"
import { secret, storefronts } from "./lib/config"
import { resolve } from "./lib/resolve"

const same = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  if (pathname === "/healthz") return NextResponse.next()

  const found = resolve(storefronts(), request.headers.get("host") ?? "", pathname)
  if (found.kind === "none") return new NextResponse("Page not found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", "x-robots-tag": "noindex" } })
  if (found.kind === "redirect") return NextResponse.redirect(found.to + search, found.permanent ? 308 : 307)

  // The hosting address is not a second public copy of the shop: people there go to the public one.
  const { edgeKeyEnv, publicOrigin } = found.storefront
  if (edgeKeyEnv && !same(request.headers.get("x-edge-key") ?? "", secret(edgeKeyEnv))) {
    return NextResponse.redirect(publicOrigin + pathname + search, 307)
  }
  // A form may only be sent from the shop's own pages.
  if (request.method !== "GET" && request.method !== "HEAD" && request.headers.get("origin") !== publicOrigin) {
    return new NextResponse("This form was not sent from the shop", { status: 403 })
  }
  const url = request.nextUrl.clone()
  url.pathname = found.path
  return NextResponse.rewrite(url)
}

export const config = { matcher: ["/((?!_next/).*)"] }
