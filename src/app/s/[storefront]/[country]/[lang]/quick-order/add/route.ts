import { MOST_TYPED } from "@/components/catalogue/lines"
import { goTo, type Params, where } from "@/lib/page"
import { POST as add } from "../../basket/add/route"

/** What was chosen for each line of a list ("pick.3" and "many.3"), as the fields that the basket's own form sends. That form does the rest. */
export async function POST(request: Request, { params }: { params: Params }) {
  const form = await request.formData(), body = new FormData()
  for (const [name, value] of form) {
    if (name.startsWith("q.")) body.append(name, value)
    if (name.startsWith("pick.") && value) body.append(`q.${value}`, String(form.get(`many.${name.slice(5)}`) ?? ""))
  }
  if (![...body.values()].some((n) => Number(n) !== 0)) return goTo(`${(await where(params)).url}/quick-order?${new URLSearchParams({ list: String(form.get("list") ?? "").slice(0, MOST_TYPED), error: "picked" })}`)
  return add(new Request(request.url, { method: "POST", body }), { params })
}
