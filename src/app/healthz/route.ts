import { storefronts } from "@/lib/config"

export const dynamic = "force-dynamic"
export function GET() {
  try {
    return Response.json({ ok: true, storefronts: storefronts().length, release: process.env.RELEASE ?? "unknown" })
  } catch {
    return Response.json({ ok: false }, { status: 503 })
  }
}
