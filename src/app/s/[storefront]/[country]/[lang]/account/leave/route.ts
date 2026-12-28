import { hasCustomers, leave } from "@/auth/customer"
import { closeDoor } from "@/auth/service"
import { session } from "@/auth/session"
import { errorCode, goTo, type Params, where } from "@/lib/page"

/** Takes back the yes. The orders stay with the seller; the account at AccessLobby and in other shops isn't touched. */
export async function POST(_: Request, { params }: { params: Params }) {
  const w = await where(params), { shop } = w
  if (!shop.access || !hasCustomers(shop)) return new Response("Page not found", { status: 404 })
  const s = await session(shop)
  if (s.state !== "active") return goTo(`${w.url}/account`)
  try { await leave(shop, s.person) } catch (error) { return goTo(`${w.url}/account?error=${errorCode(error)}`) }
  const answer = goTo(`${w.url}/account?left=1`)
  // Also what says that this person signed in here themselves: that was before they left.
  answer.headers.append("set-cookie", closeDoor(shop))
  return answer
}
