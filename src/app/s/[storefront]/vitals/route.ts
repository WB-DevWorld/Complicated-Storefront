import { z } from "zod"

/** How fast real visits were. No address of a person, no cookie, no query: only the kind of page. */
const report = z.object({ name: z.enum(["LCP", "INP", "CLS", "FCP", "TTFB"]), value: z.number().min(0).max(600_000), path: z.string().max(500) })
const KINDS = ["products", "categories", "collections", "basket", "checkout", "order", "account"]

export async function POST(request: Request, { params }: { params: Promise<{ storefront: string }> }) {
  const text = await request.text()
  let found
  try { found = text.length < 1000 ? report.safeParse(JSON.parse(text)) : null } catch { found = null }
  if (!found?.success) return new Response(null, { status: 400 })
  const { name, value, path } = found.data
  const parts = path.split("/")
  const page = KINDS.find((k) => parts.includes(k)) ?? "home"
  console.log(JSON.stringify({ event: "vital", storefront: (await params).storefront, name, value: Math.round(value * 1000) / 1000, page }))
  return new Response(null, { status: 204, headers: { "cache-control": "no-store" } })
}
