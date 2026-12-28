import { type CanActivate, type ExecutionContext, Injectable, NotFoundException, UnauthorizedException } from "@nestjs/common"
import { createHash, timingSafeEqual } from "node:crypto"
import type { IncomingMessage } from "node:http"

const LEAST_KEY = 32
const print = (x: string) => createHash("sha256").update(x).digest()

/** Whether the other server knows this door's key. Without a key on this server there is no door at all. */
export function mayEnter(context: ExecutionContext, key: string | undefined) {
  if (!key || key.length < LEAST_KEY) throw new NotFoundException()
  const given = context.switchToHttp().getRequest<IncomingMessage>().headers.authorization ?? ""
  if (!timingSafeEqual(print(given), print(`Bearer ${key}`))) throw new UnauthorizedException()
  return true
}

/** For the dashboard's server, never for people: it knows BACKEND_KEY, and has checked who may see or do what before it asks. */
@Injectable()
export class FromDashboard implements CanActivate { canActivate(context: ExecutionContext) { return mayEnter(context, process.env.BACKEND_KEY) } }
