import { takeJoin, takesOf } from "@/lib/joining"
import { goTo, type Params, where } from "@/lib/page"
import { visitorOf } from "@/lib/visitor-address"

export async function POST(request: Request, { params }: { params: Params }) {
  const w = await where(params), takes = await takesOf(w.shop).catch(() => undefined)
  if (takes === undefined) return goTo(`${w.url}/sell-with-us`) // The page says that it can't be used now.
  return takes ? takeJoin(w, takes, await request.formData(), visitorOf(w.shop, request.headers)) : new Response("Page not found", { status: 404 })
}
