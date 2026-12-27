import config from "@payload-config"
import { getPayload } from "payload"
import { backendOf } from "../../backend"

export const dynamic = "force-dynamic"
/** Whether the back end is used and answers. This dashboard works without it, so it never makes the answer below a bad one. */
async function backend() {
  const to = backendOf()
  if (!to) return "off"
  return fetch(`${to.url}/healthz`, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(1000) }).then((a) => (a.ok ? "on" : "away"), () => "away")
}
export async function GET() {
  try {
    await (await getPayload({ config })).count({ collection: "shops" })
    return Response.json({ ok: true, release: process.env.RELEASE ?? "unknown", backend: await backend() })
  } catch { return Response.json({ ok: false }, { status: 503 }) }
}
