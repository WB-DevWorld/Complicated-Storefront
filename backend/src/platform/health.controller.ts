import { Controller, Get, Inject, Res } from "@nestjs/common"
import type { ServerResponse } from "node:http"
import { Events } from "./events.js"

@Controller("healthz")
export class HealthController {
  constructor(@Inject(Events) private readonly events: Events) {}

  /** 503 when the database is away. Jobs that wait are said but don't make it unhealthy: a new copy would not help them. */
  @Get()
  async health(@Res({ passthrough: true }) response: ServerResponse) {
    response.setHeader("cache-control", "no-store")
    try { return { ok: true, release: process.env.RELEASE ?? "development", jobs: await this.events.waiting() } } catch {
      response.statusCode = 503
      return { ok: false }
    }
  }
}
