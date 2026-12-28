import { z } from "zod"
import { platformTarget } from "./hosts"

/**
 * Cloudflare for SaaS: certificates and traffic for brands' own domains, without a release. On only
 * with CLOUDFLARE_ZONE_ID, CLOUDFLARE_API_TOKEN and PLATFORM_TARGET. What the documentation says,
 * and why the certificate is checked over http: docs/architecture/DOMAINS.md.
 */
const hostnameSchema = z.object({
  id: z.string().min(1), hostname: z.string(), status: z.string().default("pending"), verification_errors: z.array(z.string()).nullish(),
  ssl: z.object({ status: z.string().default("initializing"), validation_errors: z.array(z.object({ message: z.string().optional() })).nullish() }).nullish(),
})
export type Hostname = z.infer<typeof hostnameSchema>
const answerSchema = z.object({ success: z.boolean(), errors: z.array(z.object({ code: z.number().optional(), message: z.string().optional() })).nullish(), result: z.unknown() })
/** Cloudflare refused or didn't answer. Its own words are for the log. */
export class CloudflareError extends Error { constructor(readonly status: number, message: string) { super(message) } }

// The certificate's check is answered by Cloudflare itself as soon as the domain points to it, so the brand adds no second record, now or at a renewal.
const ssl = { method: "http", type: "dv" } as const
export function cloudflare() {
  const { CLOUDFLARE_ZONE_ID: zone, CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_API: api } = process.env, target = platformTarget()
  if (!zone || !token || !target) return null
  const base = `${(api || "https://api.cloudflare.com/client/v4").replace(/\/$/, "")}/zones/${encodeURIComponent(zone)}/custom_hostnames`
  async function ask(method: string, path = "", body?: object): Promise<unknown> {
    let answer: Response
    try {
      answer = await fetch(base + path, { method, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000), headers: { authorization: `Bearer ${token}`, ...(body ? { "content-type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) })
    } catch (error) { throw new CloudflareError(0, `No answer: ${(error as Error).name}`) }
    const said = answerSchema.safeParse(await answer.json().catch(() => null))
    if (method === "DELETE" && answer.ok) return null
    if (!answer.ok || !said.success || !said.data.success) throw new CloudflareError(answer.status, (said.data?.errors ?? []).map((e) => `${e.code ?? ""} ${e.message ?? ""}`.trim()).join("; ").slice(0, 300) || `Status ${answer.status}`)
    return said.data.result
  }
  const one = (raw: unknown) => { const x = hostnameSchema.safeParse(raw); if (!x.success) throw new CloudflareError(200, "An answer that doesn't fit"); return x.data }
  const missing = (error: unknown) => { if (error instanceof CloudflareError && error.status === 404) return null; throw error }
  const id = (x: string) => `/${encodeURIComponent(x)}`
  return {
    target,
    /** Finds one that is there already, such as after a stop between Cloudflare's answer and our note of it. */
    async create(host: string): Promise<Hostname> {
      try { return one(await ask("POST", "", { hostname: host, ssl: { ...ssl, settings: { min_tls_version: "1.2" } } })) } catch (error) {
        if (!(error instanceof CloudflareError) || error.status === 0 || error.status >= 500) throw error
        const found = z.array(z.unknown()).catch([]).parse(await ask("GET", `?hostname=${encodeURIComponent(host)}`)).map(one).find((h) => h.hostname === host)
        if (found) return found
        throw error
      }
    },
    read: (x: string): Promise<Hostname | null> => ask("GET", id(x)).then(one, missing),
    /** Starts the certificate's check again. Cloudflare wants this when the domain began to point here after the hostname was made. */
    again: (x: string) => ask("PATCH", id(x), { ssl }).then(() => undefined),
    remove: (x: string) => ask("DELETE", id(x)).then(() => undefined, (error) => void missing(error)),
  }
}
export type Cloudflare = NonNullable<ReturnType<typeof cloudflare>>

/** What Cloudflare's two states mean for a shop. A certificate that is being renewed doesn't take a working shop away. */
const HOST_LOST = new Set(["moved", "deleted", "pending_deletion", "blocked", "pending_blocked"]), CERT_LOST = new Set(["expired", "deleted", "inactive", "deactivating"])
export function stateOf(h: Hostname) {
  const cert = h.ssl?.status ?? "initializing"
  return {
    live: /^active(_redeploying)?$/.test(h.status) && cert === "active",
    lost: HOST_LOST.has(h.status) || CERT_LOST.has(cert),
    stuck: cert.endsWith("_timed_out"), waits: cert === "pending_validation" || h.status === "pending" || h.status === "moved",
    blocked: h.status.includes("blocked"),
    says: [...(h.verification_errors ?? []), ...(h.ssl?.validation_errors ?? []).flatMap((e) => e.message ?? [])].join("; ").slice(0, 300),
  }
}
