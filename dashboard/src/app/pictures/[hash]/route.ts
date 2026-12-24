import config from "@payload-config"
import { getPayload } from "payload"
import { bytesOf } from "../../../pictures"
import { fromShop } from "../../../publish"

/** The shop's servers fetch each picture once. Not for people: it needs the shared key. */
export async function GET(request: Request, { params }: { params: Promise<{ hash: string }> }) {
  if (!fromShop(request)) return new Response(null, { status: 401 })
  const { hash } = await params
  const bytes = /^[0-9a-f]{64}$/.test(hash) ? await bytesOf(await getPayload({ config }), hash) : null
  return bytes ? new Response(new Uint8Array(bytes), { headers: { "content-type": "image/webp", "content-length": String(bytes.length), "cache-control": "no-store" } }) : new Response(null, { status: 404 })
}
