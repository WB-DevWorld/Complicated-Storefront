import { handedMailSchema } from "@/settings/order-email"
import { Away, askBackend, backendOf, told } from "../../backend"
import { fromShop } from "../../publish"

const say = (status: number, error: string) => Response.json({ error }, { status, headers: { "cache-control": "no-store" } })
/**
 * For the shop's servers, never for people: it needs the shared key. An email that a shop wrote goes on to the back
 * end, which sends it (docs/architecture/ORDER-EMAILS.md). Nothing of it stays here. Off until BACKEND_PARTS names
 * `mail`. A 4xx answer means that it surely wasn't kept; after any other nobody knows.
 */
export async function POST(request: Request) {
  if (!fromShop(request)) return new Response(null, { status: 401 })
  if (!(process.env.BACKEND_PARTS ?? "").split(/\s+/).includes("mail") || !backendOf()) return say(404, "This dashboard passes no emails on")
  const mail = handedMailSchema.safeParse(await request.json().catch(() => null))
  if (!mail.success) return say(400, "Not an email this dashboard can read")
  try { return Response.json(await askBackend<{ kept: true }>("messages/add", mail.data), { headers: { "cache-control": "no-store" } }) } catch (error) {
    // Never to whom, or what.
    console.error(JSON.stringify({ event: "mail_not_passed_on", storefront: mail.data.shop, reason: told(error) }))
    return error instanceof Away && error.words ? say(error.status, error.words) : say(503, "The back end didn't take it")
  }
}
