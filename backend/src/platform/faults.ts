import { type ArgumentsHost, Catch, HttpException } from "@nestjs/common"
import { BaseExceptionFilter } from "@nestjs/core"
import type { IncomingMessage } from "node:http"
import { clean, collect } from "./collect.js"

/** What a fault may say outside its database: its name, and its words without what could be about a person. */
export const sayFault = (event: string, error: Error, more: Record<string, unknown> = {}) => collect({ event, error: error.name, reason: clean(error.message), ...more }, error, "backend")

/** A request that failed through our own fault goes to the collected faults. The answer stays NestJS's own. */
@Catch()
export class Faults extends BaseExceptionFilter {
  override catch(error: unknown, host: ArgumentsHost) {
    if (!(error instanceof HttpException && error.getStatus() < 500)) {
      const request = host.switchToHttp().getRequest<IncomingMessage & { route?: { path?: string } }>()
      sayFault("server_error", error instanceof Error ? error : new Error("unknown"), { page: request.route?.path, method: request.method })
    }
    super.catch(error, host)
  }
}
