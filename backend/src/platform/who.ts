import { createParamDecorator, type ExecutionContext, UnauthorizedException } from "@nestjs/common"
import type { IncomingMessage } from "node:http"
import { z } from "zod"
import { knowsUs } from "./door.js"
import { refuse } from "./refuse.js"

const headers = z.object({
  "x-person": z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/),
  "x-person-proven-at": z.iso.datetime().optional(),
  "x-person-second": z.enum(["yes", "no", "unknown"]).default("unknown"),
})
export interface Who {
  /** AccessLobby's number of the person. Rights rest on it alone: never on an email or a name, which can change hands. */
  id: string
  /** When they last entered a password or used a passkey, maybe for another app. Null when AccessLobby did not say. */
  provenAt: Date | null
  /** Whether with a second step. No reason to refuse anybody yet: AccessLobby must agree first. */
  second: "yes" | "no" | "unknown"
}
/** The person the dashboard's server asks for. It has checked their sign-in; what they may do is decided here, by their id. */
export function whoIs(request: Pick<IncomingMessage, "headers">): Who {
  // Not only FromDashboard: these headers mean nothing from anybody else, also where somebody forgot the guard.
  const said = knowsUs(request) ? headers.safeParse(request.headers) : null
  if (!said?.success) throw new UnauthorizedException()
  const proven = said.data["x-person-proven-at"]
  return { id: said.data["x-person"], provenAt: proven ? new Date(proven) : null, second: said.data["x-person-second"] }
}
/** `@Who() who: Who` in a controller. A request that names nobody is refused before the method runs. */
export const Who = createParamDecorator((_: unknown, context: ExecutionContext) => whoIs(context.switchToHttp().getRequest<IncomingMessage>()))

/** So long somebody may go on after they entered their password. */
const FRESH_MINUTES = 15
/** Before a step that a thief with somebody's open browser must not take, such as where money goes. AccessLobby not saying when counts as long ago. */
export function freshly(who: Who): void {
  if (!who.provenAt || Date.now() - who.provenAt.getTime() > FRESH_MINUTES * 60_000) refuse(`Confirm first that it is you: enter your password or use your passkey again. That counts for ${FRESH_MINUTES} minutes.`, 409)
}
