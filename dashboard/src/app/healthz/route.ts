import config from "@payload-config"
import { getPayload } from "payload"

export const dynamic = "force-dynamic"
export async function GET() {
  try {
    await (await getPayload({ config })).count({ collection: "shops" })
    return Response.json({ ok: true, release: process.env.RELEASE ?? "unknown" })
  } catch { return Response.json({ ok: false }, { status: 503 }) }
}
