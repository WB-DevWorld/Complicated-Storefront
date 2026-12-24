import { kit, sessionOf } from "../../../auth"

type Context = { params: Promise<{ step: string }> }
const off = () => new Response("Sign-in is not set up on this server yet.", { status: 503 })

export async function GET(request: Request, { params }: Context) {
  const service = kit(), { step } = await params
  if (!service) return off()
  if (step === "sign-in") return service.signIn(request)
  if (step === "callback") return service.callback(request)
  if (step === "session") { const s = await sessionOf(request.headers); return Response.json({ expiresAt: s.state === "active" ? s.expiresAt : null }, { headers: { "cache-control": "no-store" } }) }
  if (step === "renewed") return new Response("You are signed in again. Close this tab and go on where you were.", { headers: { "content-type": "text/plain; charset=utf-8" } })
  return new Response(null, { status: 404 })
}
export async function POST(request: Request, { params }: Context) {
  const service = kit()
  if (!service) return off()
  return (await params).step === "sign-out" ? service.signOut(request) : new Response(null, { status: 404 })
}
