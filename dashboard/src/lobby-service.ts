import { createPrivateKey, randomUUID } from "node:crypto"
import { SignJWT } from "jose"
import { z } from "zod"

/**
 * AccessLobby's calls for a platform with many shops: ask for one shop's sign-in, let it look for the
 * DNS record, and read where the request stands. It can approve and change nothing. On only with
 * SHOP_ACCOUNTS and SHOP_ACCOUNTS_KEY. The contract: accesslobby.platform-application.v0.1, on
 * https://github.com/WB-DevWorld/AccessLobby/issues/397.
 */
const site = z.url({ protocol: /^https?$/ }).refine((u) => new URL(u).origin === u, "an origin without a path")
const settingsSchema = z.object({ issuer: z.url(), api: site, website: site, clientId: z.string().min(1), kid: z.string().min(1) })
export type LobbySettings = z.infer<typeof settingsSchema>

export const SAYS = ["address_proof_needed", "in_review", "activating", "active", "not_approved", "suspended", "cancelled"] as const
const answerSchema = z.object({ application: z.object({ clientId: z.string(), status: z.enum(SAYS), addressProof: z.object({ type: z.string().optional(), host: z.string(), value: z.string() }).nullish() }) })
export type Application = z.infer<typeof answerSchema>["application"]
export type Wish = { clientId: string; name: string; description?: string; redirectUri: string; logoutUri: string; visibility: "hidden"; admission: "authenticated_open" }

/** AccessLobby refused or didn't answer. `code` is its own short word. */
export class LobbyError extends Error { constructor(readonly status: number, readonly code: string) { super(`${status} ${code}`) } }

export function lobbyService() {
  const { SHOP_ACCOUNTS: typed, SHOP_ACCOUNTS_KEY: key } = process.env
  if (!typed || !key) return null
  let raw: unknown
  try { raw = JSON.parse(typed) } catch { raw = null }
  const read = settingsSchema.safeParse(raw)
  // Its values aren't secret, but what somebody typed by mistake may be.
  if (!read.success) throw new Error("SHOP_ACCOUNTS isn't what docs/architecture/SIGN-IN.md asks for")
  const settings = read.data
  const signer = () => { try { return key.includes("BEGIN") ? createPrivateKey(key) : createPrivateKey({ key: Buffer.from(key.trim(), "base64"), format: "der", type: "pkcs8" }) } catch { throw new Error("SHOP_ACCOUNTS_KEY isn't a private key") } }
  const fetched = async (url: string, init: RequestInit) => { try { return await fetch(url, { ...init, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15_000) }) } catch { throw new LobbyError(0, "no_answer") } }
  async function token() {
    const now = Math.floor(Date.now() / 1000)
    const proof = await new SignJWT({}).setProtectedHeader({ alg: "ES256", kid: settings.kid }).setIssuer(settings.clientId).setSubject(settings.clientId).setAudience(settings.issuer).setJti(randomUUID()).setIssuedAt(now).setExpirationTime(now + 55).sign(signer())
    const answer = await fetched(`${settings.issuer}/protocol/openid-connect/token`, { method: "POST", body: new URLSearchParams({ grant_type: "client_credentials", client_id: settings.clientId, client_assertion_type: "urn:ietf:params:oauth:client-assertion-type:jwt-bearer", client_assertion: proof }) })
    const said = z.object({ access_token: z.string().min(1) }).safeParse(await answer.json().catch(() => null))
    if (!answer.ok || !said.success) throw new LobbyError(answer.status, "no_pass")
    return said.data.access_token
  }
  async function ask(method: "GET" | "POST", path = "", body?: Wish): Promise<Application> {
    const answer = await fetched(`${settings.api}/v1/platform-applications${path}`, { method, headers: { authorization: `Bearer ${await token()}`, ...(body ? { "content-type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) })
    const said: unknown = await answer.json().catch(() => null)
    if (!answer.ok) throw new LobbyError(answer.status, z.object({ error: z.string() }).safeParse(said).data?.error ?? "unknown")
    const read = answerSchema.safeParse(said)
    if (!read.success) throw new LobbyError(answer.status, "not_understood")
    return read.data.application
  }
  const one = (id: string) => `/${encodeURIComponent(id)}`
  return {
    settings,
    /** The same request sent twice is one request, so a lost answer can be asked for again. */
    request: (wish: Wish) => ask("POST", "", wish),
    checkAddress: (id: string) => ask("POST", `${one(id)}/check-address`),
    read: (id: string) => ask("GET", one(id)),
  }
}
