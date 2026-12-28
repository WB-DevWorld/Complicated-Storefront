import type { CollectionConfig, Endpoint, Field, PayloadRequest } from "payload"
import { idOf, isOwner, ownerOnly, refuse } from "./access"
import { businessesOn, oursAmong } from "./businesses"
import { inLine } from "./domain-steps"
import { note } from "./history"
import { type Application, LobbyError, lobbyService, SAYS } from "./lobby-service"
import { recordOf } from "./publish"
import { fits } from "./rules"

/**
 * Customers' accounts for a new shop. Every shop has its own registration at AccessLobby, and a
 * person there reviews each one. Here the platform owner prepares the request, looks at what can
 * never be changed, and sends it. Nothing is sent by itself. Only for shops of the owner's own
 * companies: docs/decisions/sign-in-door.md.
 */
export const STAGES = {
  prepared: "Not sent yet", address_proof_needed: "Waiting for the DNS record", in_review: "AccessLobby is reviewing it", activating: "Approved, being switched on",
  active: "Ready to use", not_approved: "Not approved", suspended: "Stopped by AccessLobby", cancelled: "Cancelled",
} as const satisfies Record<"prepared" | (typeof SAYS)[number], string>
type Stage = keyof typeof STAGES
type Line = { id: number; shop: unknown; clientId: string; name: string; description?: string | null; ours?: boolean | null; status: Stage; address: string; proofHost?: string | null; proofValue?: string | null; checkedAt?: string | null; reason?: string | null }
/** AccessLobby takes one look a minute for each request. */
const PAUSE = 60_000
/** While one of these stands, a second request for the shop would only confuse. */
const OPEN: Stage[] = ["prepared", "address_proof_needed", "in_review", "activating", "active"]

const app = (field: Field): Field => ({ ...field, access: { create: () => false, update: () => false }, admin: { ...(field as { admin?: object }).admin, readOnly: true } }) as Field

/** Where customers see the shop now. AccessLobby binds the registration to exactly this. */
async function addressOf(req: PayloadRequest, shop: unknown): Promise<string> {
  const record = (await recordOf(req.payload, shop, false) ?? await recordOf(req.payload, shop, true)) as { publicOrigin?: string; publicPath?: string } | undefined
  if (!record?.publicOrigin) refuse("Give this shop its address first", 400)
  const { protocol, hostname, origin } = new URL(record.publicOrigin)
  if (protocol !== "https:" || !hostname.includes(".") || hostname.endsWith(".localhost") || /^[\d.]+$/.test(hostname)) refuse(`AccessLobby only takes a public https address, and this shop is at ${record.publicOrigin}`, 400)
  return origin + (record.publicPath ?? "")
}
const callback = (address: string) => `${address}/account/callback`, afterwards = (address: string) => `${address}/account/signed-out`

/** Where the registry is on, it has to agree with the tick. No answer from it is a no. */
async function ownCompanys(req: PayloadRequest, shop: unknown) {
  if (!businessesOn()) return
  const { key } = await req.payload.findByID({ collection: "shops", id: shop as number, draft: true, depth: 0, overrideAccess: true, req, select: { key: true } })
  if (!(await oursAmong([key])).includes(key)) refuse("The list of businesses doesn't say that this shop belongs to one of your own companies. Mark its company there first, under Businesses and their people.", 409)
}

const plain: Record<string, string> = {
  client_id_taken: "This app ID is used already, or was sent before with other values. An app ID can't be used twice: prepare a new request with another one.",
  machine_access_denied: "AccessLobby doesn't let this dashboard ask now. Look at the service's page at AccessLobby.",
  origin_proof_missing: "AccessLobby doesn't see the DNS record yet. That can take hours after you add it.",
  too_many_application_requests: "Twenty requests are waiting at AccessLobby already. Finish some of them first.",
  origin_verification_unavailable: "The DNS lookup didn't answer. Try again in a minute.",
  request_budget_exceeded: "Too many questions in a short time. Try again in a minute.",
  platform_application_not_found: "AccessLobby doesn't know this request, or the app has another owner now.",
}
const inWords = (e: LobbyError) => plain[e.code] ?? (e.status === 0 || e.status >= 500 ? "AccessLobby doesn't answer. Try again later." : `AccessLobby refused this (${e.code}).`)
const heard = (a: Application) => ({ status: a.status, proofHost: a.addressProof?.host ?? null, proofValue: a.addressProof?.value ?? null, checkedAt: new Date().toISOString(), reason: null })

async function seen(req: PayloadRequest): Promise<Line> {
  if (!req.user) refuse("Sign in first", 401)
  if (!isOwner(req.user)) refuse("Only the platform owner can do this")
  const id = Number(req.routeParams?.id)
  const found = Number.isSafeInteger(id) ? (await req.payload.find({ collection: "shop-accounts", where: { id: { equals: id } }, limit: 1, depth: 0, overrideAccess: true, req })).docs[0] : undefined
  return (found as Line | undefined) ?? refuse("There is no such request", 404)
}
const write = (req: PayloadRequest, id: number, data: object) => req.payload.update({ collection: "shop-accounts", id, data: data as never, depth: 0, overrideAccess: true, req, context: { byApp: true } })
const service = () => lobbyService() ?? refuse("Asking AccessLobby from here isn't set up yet. Its steps are in docs/architecture/SIGN-IN.md.", 409)

/** What the page of one request shows: how far it is, what will be or was sent, and what can be done. */
export type Accounts = { status: Stage; words: string; reason: string | null; on: boolean; checkedAt: string | null; sends: { name: string; clientId: string; callback: string; afterwards: string }; record: { name: string; value: string } | null; moved: string | null; may: { send: boolean; look: boolean; use: boolean } }
async function next(req: PayloadRequest, l: Line): Promise<Accounts> {
  let now: string | null = null
  try { now = await addressOf(req, idOf(l.shop)) } catch { /* It says so when somebody sends it. */ }
  const on = Boolean(lobbyService()), waits = l.status === "address_proof_needed" || l.status === "in_review" || l.status === "activating"
  return { status: l.status, words: STAGES[l.status], reason: l.reason ?? null, on, checkedAt: l.checkedAt ?? null,
    sends: { name: l.name, clientId: l.clientId, callback: callback(l.address), afterwards: afterwards(l.address) },
    record: l.status === "address_proof_needed" && l.proofHost && l.proofValue ? { name: l.proofHost, value: l.proofValue } : null,
    moved: now && now !== l.address ? now : null,
    may: { send: on && l.status === "prepared", look: on && (waits || l.status === "active" || l.status === "suspended"), use: on && l.status === "active" && now === l.address } }
}
const button = (name: string, work: (req: PayloadRequest, l: Line) => Promise<unknown>): Endpoint => ({
  path: `/:id/${name}`, method: "post",
  handler: async (req) => {
    const first = await seen(req)
    // One at a time for each shop, so that two presses send one request.
    await inLine(`accounts ${idOf(first.shop)}`, async () => work(req, await seen(req)))
    return Response.json(await next(req, await seen(req)), { headers: { "cache-control": "no-store" } })
  },
})

const endpoints: Endpoint[] = [
  { path: "/:id/next", method: "get", handler: async (req) => Response.json(await next(req, await seen(req)), { headers: { "cache-control": "no-store" } }) },
  button("send", async (req, l) => {
    if (l.status !== "prepared") refuse("This request was sent already", 409)
    if (!l.ours) refuse("Tick first that the shop belongs to one of your own companies. AccessLobby takes no others yet.", 409)
    const lobby = service(), address = await addressOf(req, idOf(l.shop))
    if (address !== l.address) { await write(req, l.id, { address }); refuse("The shop's address has changed since you prepared this. Look at the new one below, then send it.", 409) }
    await ownCompanys(req, idOf(l.shop))
    // What was sent is written down again with the answer: somebody may have saved other words meanwhile.
    const { clientId, name, description } = l
    try { await write(req, l.id, { clientId, name, description, address, ...heard(await lobby.request({ clientId, name, ...(description ? { description } : {}), redirectUri: callback(address), logoutUri: afterwards(address), visibility: "hidden", admission: "authenticated_open" })) }) }
    catch (error) { if (!(error instanceof LobbyError)) throw error; refuse(inWords(error), 502) }
  }),
  button("look", async (req, l) => {
    if (l.status === "prepared") refuse("This request wasn't sent yet", 409)
    if (l.checkedAt && Date.now() - Date.parse(l.checkedAt) < PAUSE) refuse("AccessLobby takes one look a minute. Wait a little, then try again.", 429)
    const lobby = service()
    try { await write(req, l.id, heard(await (l.status === "address_proof_needed" ? lobby.checkAddress(l.clientId) : lobby.read(l.clientId)))) } catch (error) {
      if (!(error instanceof LobbyError)) throw error
      // The request stood somewhere else than we thought, such as after a person proved the address on their website.
      if (error.code === "application_verification_unavailable") try { return await write(req, l.id, heard(await lobby.read(l.clientId))) } catch (again) { if (!(again instanceof LobbyError)) throw again }
      await write(req, l.id, { reason: inWords(error), checkedAt: new Date().toISOString() })
    }
  }),
  // Into the shop's draft only. The platform owner looks at it and publishes, as for any other connection.
  button("use", async (req, l) => {
    if (l.status !== "active") refuse("AccessLobby hasn't switched this on yet", 409)
    if (await addressOf(req, idOf(l.shop)) !== l.address) refuse("The shop has moved since. This registration only works at its old address: prepare a new one.", 409)
    const { issuer, api, website } = service().settings, id = idOf(l.shop) as number
    const shop = await req.payload.findByID({ collection: "shops", id, draft: true, depth: 0, overrideAccess: true, req })
    await req.payload.update({ collection: "shops", id, draft: true, depth: 0, overrideAccess: true, req, data: { connection: { ...shop.connection, signIn: { ...shop.connection?.signIn, clientId: l.clientId, issuer, api, website, privateKeyEnv: null } }, _status: "draft" } })
    await note(req, { shop: id, what: "accounts", words: `Put customer sign-in (${l.clientId}) into the shop's draft` })
  }),
]

export const ShopAccounts: CollectionConfig = {
  slug: "shop-accounts",
  labels: { singular: "Request for customer accounts", plural: "Customer accounts of new shops" },
  admin: { useAsTitle: "name", defaultColumns: ["shop", "status", "clientId", "address", "checkedAt"], group: false, hideAPIURL: true, disableCopyToLocale: true, hidden: ({ user }) => !isOwner(user),
    description: "Customers sign in through AccessLobby, and AccessLobby reviews each shop. A new shop can sell to guests at once; its customers get accounts when the review is done. Prepare the request here, check it, then send it. Only for shops of your own companies: AccessLobby takes no others yet." },
  defaultSort: "-createdAt",
  disableDuplicate: true,
  disableBulkEdit: true,
  endpoints,
  access: { create: ownerOnly, read: ownerOnly,
    // What was sent can't be changed at AccessLobby either.
    update: ({ req }) => isOwner(req.user) && { status: { equals: "prepared" } }, delete: ({ req }) => isOwner(req.user) && { status: { equals: "prepared" } } },
  hooks: {
    beforeChange: [async ({ req, data, originalDoc, operation, context }) => {
      if (context.byApp) return data
      const shop = idOf(originalDoc?.shop) ?? idOf(data.shop)
      if (!shop) refuse("Choose a shop first", 400)
      const same = { collection: "shop-accounts", overrideAccess: true, req } as const, other = originalDoc?.id ? [{ id: { not_equals: originalDoc.id } }] : []
      if (operation === "create" && (await req.payload.count({ ...same, where: { and: [{ shop: { equals: shop } }, { status: { in: OPEN } }, { address: { equals: await addressOf(req, shop) } }] } })).totalDocs) refuse("This shop has a request for this address already. Open that one.", 409)
      if (data.clientId && (await req.payload.count({ ...same, where: { and: [{ clientId: { equals: data.clientId } }, ...other] } })).totalDocs) refuse("Another request here uses this app ID. Choose a new one.", 409)
      return { ...data, shop, address: await addressOf(req, shop), ...(operation === "create" ? { status: "prepared" } : {}) }
    }],
    afterChange: [async ({ req, doc, previousDoc, operation }) => {
      if (operation !== "create" && doc.status !== previousDoc.status) await note(req, { shop: doc.shop, what: "accounts", words: `${previousDoc.status === "prepared" ? `Asked AccessLobby for customer accounts as ${doc.clientId}` : `Customer accounts, ${doc.clientId}`}: ${STAGES[doc.status as Stage]}` })
    }],
  },
  fields: [
    { name: "steps", type: "ui", admin: { disableListColumn: true, condition: (_, __, { operation }) => operation === "update", components: { Field: "/components/shop-accounts#AccountSteps" } } },
    { name: "shop", type: "relationship", relationTo: "shops", required: true, index: true, access: { update: () => false }, admin: { allowCreate: false, allowEdit: false, appearance: "select" } },
    { name: "ours", label: "This shop belongs to one of our own companies", type: "checkbox", defaultValue: false, admin: { description: "AccessLobby doesn't take shops of other companies yet. Their customers order as guests." } },
    { name: "name", label: "Name customers see when they sign in", type: "text", required: true, minLength: 2, maxLength: 120 },
    { name: "clientId", label: "App ID", type: "text", required: true, index: true, validate: fits(/^[a-z0-9_-]{1,80}$/, "Small letters, numbers, dashes and underscores, 80 at most"), admin: { placeholder: "north-shop", description: "Your choice, and for good: AccessLobby never gives the same one again, also when it refuses the request. It is no secret." } },
    { name: "description", label: "One line about the shop, for the reviewer", type: "text", minLength: 10, maxLength: 280 },
    app({ name: "address", label: "The shop's address", type: "text", required: true, admin: { description: "Taken from the shop. Accounts work at this address only, so give the shop its lasting address first." } }),
    app({ name: "status", label: "How far it is", type: "select", required: true, defaultValue: "prepared", index: true, options: Object.entries(STAGES).map(([value, label]) => ({ value, label })), admin: { condition: () => false } }),
    app({ name: "checkedAt", label: "Last checked", type: "date", admin: { condition: () => false } }),
    app({ name: "proofHost", type: "text", admin: { hidden: true } }), app({ name: "proofValue", type: "text", admin: { hidden: true } }), app({ name: "reason", type: "text", admin: { hidden: true } }),
  ],
}
