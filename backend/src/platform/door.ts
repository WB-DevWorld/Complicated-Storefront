import { type CanActivate, type ExecutionContext, Injectable, NotFoundException, UnauthorizedException } from "@nestjs/common"
import { createHash, timingSafeEqual } from "node:crypto"
import type { IncomingMessage } from "node:http"

const LEAST_KEY = 32
const print = (x: string) => createHash("sha256").update(x).digest()

/** Whether a request brings the key that only the dashboard's server has. */
export function knowsUs({ headers }: Pick<IncomingMessage, "headers">) {
  const key = process.env.BACKEND_KEY
  return Boolean(key && key.length >= LEAST_KEY) && timingSafeEqual(print(headers.authorization ?? ""), print(`Bearer ${key}`))
}

/**
 * For the dashboard's server, never for people: it knows BACKEND_KEY, and has checked who may see or do what before it
 * asks. Without the key on this server there is no door at all.
 */
@Injectable()
export class FromDashboard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const key = process.env.BACKEND_KEY
    if (!key || key.length < LEAST_KEY) throw new NotFoundException()
    if (!knowsUs(context.switchToHttp().getRequest<IncomingMessage>())) throw new UnauthorizedException()
    return true
  }
}
