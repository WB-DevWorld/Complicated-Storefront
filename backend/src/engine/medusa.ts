import { Injectable } from "@nestjs/common"
import { z } from "zod"

/** Medusa understood and says no. Asking again would change nothing, so a person has to look. */
export class NotTaken extends Error {}

type Query = Record<string, string>
const PATIENCE = 8000

/**
 * The only door through which we change something in Medusa. Reading orders is `sales`. The key is a secret admin key
 * and Medusa has no walls inside, so no business and no seller ever gets it.
 */
@Injectable()
export class MedusaAdmin {
  private stop?: AbortSignal
  /** The same door, which shuts at this signal. */
  until(signal: AbortSignal) { const m = new MedusaAdmin(); m.stop = signal; return m }

  get(path: string, query: Query = {}) { return this.ask("GET", `${path}?${new URLSearchParams(query)}`) }
  post(path: string, body: object) { return this.ask("POST", path, body) }
  delete(path: string) { return this.ask("DELETE", path) }

  private async ask(method: "GET" | "POST" | "DELETE", path: string, body?: object): Promise<Record<string, unknown>> {
    this.stop?.throwIfAborted()
    const { MEDUSA_URL: url, MEDUSA_ADMIN_KEY: key } = process.env
    if (!url || !key) throw new Error("MEDUSA_URL or MEDUSA_ADMIN_KEY is missing")
    const answer = await fetch(`${url.replace(/\/+$/, "")}/admin/${path}`, { method, redirect: "error", signal: AbortSignal.any([AbortSignal.timeout(PATIENCE), ...(this.stop ? [this.stop] : [])]),
      headers: { authorization: `Basic ${Buffer.from(`${key}:`).toString("base64")}`, ...(body ? { "content-type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) })
    if (answer.ok) return (await answer.json()) as Record<string, unknown>
    // 401 and 403 are about our key, 409 and 429 about the moment. They pass, or somebody repairs them.
    if ([400, 404, 422].includes(answer.status)) {
      const said = z.object({ message: z.string() }).safeParse(await answer.json().catch(() => null))
      throw new NotTaken(`Medusa refused it (${answer.status}): ${said.success ? said.data.message.slice(0, 300) : "without a reason"}`)
    }
    throw new Error(`Medusa answered ${answer.status}`)
  }
}
