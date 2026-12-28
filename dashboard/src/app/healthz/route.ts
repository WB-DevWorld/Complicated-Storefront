import config from "@payload-config"
import { readFile } from "node:fs/promises"
import { getPayload } from "payload"
import { backendOf } from "../../backend"

export const dynamic = "force-dynamic"
/** Whether the back end is used and answers. This dashboard works without it, so it never makes the answer below a bad one. */
async function backend() {
  const to = backendOf()
  if (!to) return "off"
  return fetch(`${to.url}/healthz`, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(1000) }).then((a) => (a.ok ? "on" : "away"), () => "away")
}
/** For which release each database was last copied, or that it failed: deploy/dashboard.yml writes it, deploy/check-copy.mjs reads it. */
const copied = async () => Object.fromEntries(await Promise.all(["dashboard", "backend"].map(async (name) => [name, await readFile(`/copied/${name}`, "utf8").then((text) => text.trim(), () => "")])))
export async function GET() {
  try {
    await (await getPayload({ config })).count({ collection: "shops" })
    return Response.json({ ok: true, release: process.env.RELEASE ?? "unknown", backend: await backend(), copied: await copied() })
  } catch { return Response.json({ ok: false, backend: await backend(), copied: await copied() }, { status: 503 }) }
}
