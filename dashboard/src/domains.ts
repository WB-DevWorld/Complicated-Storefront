import { randomBytes } from "node:crypto"
import { type CollectionConfig, commitTransaction, type Endpoint, type Field, initTransaction, killTransaction, type PayloadRequest } from "payload"
import { idOf, inShopsWith, isOwner, may, nobody, onlyShopWith, refuse, shopsWith, somewhere } from "./access"
import { READS } from "./permissions"
import { note } from "./history"
import { type Domain, inLine, serviceOn, type Status, STATUSES, step, takeDown, target, typedElsewhere } from "./domain-steps"
import { cloudflare } from "./cloudflare"
import { BadHost, cleanHost, isBare, isPlatforms } from "./hosts"
import { proofName, proofValue } from "./proof"
import { roomFor } from "./opening"
import { check, remember } from "./publish"

/**
 * Brands' own domains. A brand's owner adds one here and proves it with a record in DNS; the rest
 * goes by itself (domain-steps.ts). Nobody can write what the app finds out: through the API a domain
 * can only be added, and the four buttons below do the rest, each with its own check.
 */
const MOST = 20, MOST_A_DAY = 40, PAUSE = 15_000
const app = (field: Field, shown = false): Field => ({ ...field, access: { create: () => false, update: () => false }, admin: { ...(field as { admin?: object }).admin, readOnly: true, ...(shown ? {} : { hidden: true }) } }) as Field

const find = async (req: PayloadRequest, id: unknown) => (await req.payload.find({ collection: "domains", where: { id: { equals: id } }, limit: 1, depth: 0, overrideAccess: false, req })).docs[0] as Domain | undefined
/** The domain in the address, if this person may see it. To everybody else it doesn't exist. */
async function seen(req: PayloadRequest): Promise<Domain> {
  if (!req.user) refuse("Sign in first", 401)
  const id = Number(req.routeParams?.id), d = Number.isSafeInteger(id) ? await find(req, id) : undefined
  return d ?? refuse("There is no such domain in your shops", 404)
}
/** A button for whoever runs the shop. It reads the domain again when its turn has come. */
const button = (name: string, work: (req: PayloadRequest, d: Domain) => Promise<unknown>, who = (req: PayloadRequest, d: Domain) => may(req.user, d.shop, "domains.manage")): Endpoint => ({
  path: `/:id/${name}`, method: "post",
  handler: async (req) => {
    const first = await seen(req)
    if (!who(req, first)) refuse("You may not change this shop's domains. Ask its owner.")
    await inLine(idOf(first.shop), async () => {
      const d = await seen(req)
      if (d.status === "removed") refuse("This domain was removed. Add it again to use it.", 409)
      await work(req, d)
    })
    return Response.json(await next(req, await seen(req)), { headers: { "cache-control": "no-store" } })
  },
})
/** Changes the shop's public address the way a publish does: all of it or nothing, and never onto another shop's address. */
async function moving(req: PayloadRequest, shop: unknown, work: () => Promise<unknown>) {
  const mine = await initTransaction(req)
  try {
    await remember(req, shop)
    await work()
    await check(req, shop, true)
    if (mine) await commitTransaction(req)
  } catch (error) { await killTransaction(req); throw error }
}
const write = (req: PayloadRequest, id: number, data: Partial<Domain>) => req.payload.update({ collection: "domains", id, data: data as never, depth: 0, overrideAccess: true, req })

/** What the form shows beside a domain: the records to add, how far it is and what this person can do. */
export type Next = { host: string; status: Status; words: string; reason: string | null; main: boolean; bare: boolean; checkedAt: string | null; missingSince: string | null; records: { type: "TXT" | "CNAME"; name: string; value: string; why: string }[]; may: { check: boolean; main: boolean; back: boolean; remove: boolean; live: boolean } }
async function next(req: PayloadRequest, d: Domain): Promise<Next> {
  const run = may(req.user, d.shop, "domains.manage"), there = d.status !== "removed", to = target()
  return {
    host: d.host, status: d.status, words: STATUSES[d.status], reason: d.reason ?? null, main: Boolean(d.main), bare: isBare(d.host), checkedAt: d.checkedAt ?? null, missingSince: d.missingSince ?? null,
    records: there ? [
      { type: "TXT", name: proofName(d.host), value: proofValue(d.token), why: "Proves that the domain is yours. Leave it there for as long as the shop uses the domain." },
      ...(to ? [{ type: "CNAME" as const, name: d.host, value: to, why: "Brings visitors to your shop. Add it when you are ready to move: from then on, the domain no longer opens what it opens today." }] : []),
    ] : [],
    may: { check: run && there, main: run && d.status === "live" && !d.main, back: run && d.status === "live" && Boolean(d.main), remove: run && there, live: isOwner(req.user) && d.status === "proven" && !serviceOn() },
  }
}

const endpoints: Endpoint[] = [
  { path: "/:id/next", method: "get", handler: async (req) => Response.json(await next(req, await seen(req)), { headers: { "cache-control": "no-store" } }) },
  button("check", async (req, d) => {
    if (d.checkedAt && Date.now() - Date.parse(d.checkedAt) < PAUSE) refuse("We checked a moment ago. Wait a little, then try again.", 429)
    await step(req.payload, d.id, undefined, true)
  }),
  button("main", (req, d) => {
    if (d.status !== "live") refuse("This domain doesn't work yet, so it can't be the shop's address", 409)
    return moving(req, idOf(d.shop), async () => {
      const { docs } = await req.payload.find({ collection: "domains", where: { and: [{ shop: { equals: idOf(d.shop) } }, { main: { equals: true } }] }, depth: 0, pagination: false, overrideAccess: true, req })
      for (const x of docs) if (x.id !== d.id) await write(req, x.id as number, { main: false })
      await write(req, d.id, { main: true })
    })
  }),
  // Back to the address the shop had before.
  button("back", (req, d) => moving(req, idOf(d.shop), () => write(req, d.id, { main: false }))),
  button("remove", async (req, d) => {
    await moving(req, idOf(d.shop), () => write(req, d.id, { status: "removed", held: null, main: false, reason: null }))
    const gone = await find(req, d.id)
    if (gone) await takeDown(req.payload, gone, cloudflare())
  }),
  button("live", (req, d) => {
    if (serviceOn()) refuse("The domain service is on: it says itself when a domain works", 409)
    if (d.status !== "proven") refuse("Only a proven domain can be marked as working", 409)
    return write(req, d.id, { status: "live", wasLive: true, reason: d.missingSince ? d.reason : null })
  }, (req) => isOwner(req.user)),
]

export const Domains: CollectionConfig = {
  slug: "domains",
  labels: { singular: "Domain", plural: "Domains" },
  admin: { useAsTitle: "host", defaultColumns: ["host", "shop", "status", "main", "checkedAt"], group: false, hideAPIURL: true, baseFilter: () => ({ status: { not_equals: "removed" } }),
    description: "Your own web address for your shop, such as www.brand.com. Add it, copy two records to the place where you bought the domain, and choose it as the shop's address once it works." },
  defaultSort: "host",
  disableDuplicate: true,
  endpoints,
  access: {
    create: ({ req }) => somewhere(req.user, "domains.manage"),
    // Who works on the shop may look. Who only sees orders may not.
    read: inShopsWith("shop", READS),
    // There is a button for everything that may be changed, and a removed one stays as a note.
    update: nobody, delete: nobody,
  },
  hooks: {
    beforeChange: [async ({ req, data, operation }) => {
      if (operation !== "create") return data
      const shop = idOf(data.shop)
      if (!shop) refuse("Choose a shop first", 400)
      if (req.user && !may(req.user, shop, "domains.manage")) refuse("You may not add a domain to this shop. Ask its owner.")
      let host = ""
      try { host = cleanHost(data.host) } catch (error) { if (error instanceof BadHost) refuse(error.message, 400); throw error }
      if (isPlatforms(host)) refuse("This address belongs to the platform. Add a domain of your own.", 400)
      const common = { collection: "domains", overrideAccess: true, req } as const, own = { shop: { equals: shop } }
      if ((await req.payload.count({ ...common, where: { and: [own, { host: { equals: host } }, { status: { not_equals: "removed" } }] } })).totalDocs) refuse("This shop has this domain already", 400)
      if ((await req.payload.count({ ...common, where: { held: { equals: host } } })).totalDocs || await typedElsewhere(req.payload, host, shop)) refuse("Another shop here uses this domain. If it is yours, ask the platform owner.", 400)
      if ((await req.payload.count({ ...common, where: { and: [own, { status: { not_equals: "removed" } }] } })).totalDocs >= MOST) refuse(`A shop can have ${MOST} domains. Remove one first.`, 400)
      ;(await roomFor(req, Number(shop), "domains"))((await req.payload.count({ ...common, where: { and: [own, { status: { not_equals: "removed" } }] } })).totalDocs)
      if ((await req.payload.count({ ...common, where: { and: [own, { createdAt: { greater_than: new Date(Date.now() - 86_400_000).toISOString() } }] } })).totalDocs >= MOST_A_DAY) refuse("Too many domains were added today. Try again tomorrow.", 429)
      return { shop, host, status: "waiting", reason: "Add the TXT record below at the place where you bought the domain.", token: randomBytes(24).toString("base64url"), main: false, wasLive: false, addedBy: req.user?.id ?? null }
    }],
    afterChange: [async ({ req, doc, previousDoc, operation }) => {
      const words = operation === "create" ? `Added the domain ${doc.host}`
        : doc.status !== previousDoc.status && doc.status === "removed" ? `Removed the domain ${doc.host}`
        : doc.status !== previousDoc.status && doc.status === "live" ? `The domain ${doc.host} works`
        : Boolean(doc.main) !== Boolean(previousDoc.main) ? (doc.main ? `${doc.host} is now the shop's address` : `${doc.host} is no longer the shop's address`) : null
      if (words) await note(req, { shop: doc.shop, what: "domain", words })
    }],
  },
  fields: [
    { name: "shop", type: "relationship", relationTo: "shops", required: true, index: true, admin: { allowCreate: false, allowEdit: false, appearance: "select" },
      defaultValue: onlyShopWith("domains.manage"),
      filterOptions: ({ user }) => isOwner(user) || { id: { in: shopsWith(user, "domains.manage", true) } } },
    { name: "host", label: "Domain", type: "text", required: true, index: true, admin: { placeholder: "www.brand.com", description: "With www or another word in front is easiest. A bare domain such as brand.com works only where DNS allows it: the next page says how." } },
    { name: "steps", type: "ui", admin: { disableListColumn: true, condition: (_, __, { operation }) => operation === "update", components: { Field: "/components/domain#DomainSteps" } } },
    app({ name: "status", type: "select", required: true, index: true, defaultValue: "waiting", options: Object.entries(STATUSES).map(([value, label]) => ({ value, label })), admin: { condition: () => false } }, true),
    app({ name: "main", label: "The shop's address", type: "checkbox", defaultValue: false, admin: { components: { Cell: "/components/cells#MainCell" }, condition: () => false } }, true),
    app({ name: "checkedAt", label: "Last checked", type: "date", admin: { condition: () => false } }, true),
    app({ name: "reason", type: "text" }), app({ name: "token", type: "text", required: true }),
    /** The host name while this domain is proven, empty otherwise. Unique, so the database itself gives a name to one shop only. */
    app({ name: "held", type: "text", unique: true, index: true }),
    app({ name: "provenAt", type: "date" }), app({ name: "missingSince", type: "date" }), app({ name: "askedAt", type: "date" }),
    app({ name: "wasLive", type: "checkbox", defaultValue: false }), app({ name: "cloudflareId", type: "text", index: true }),
    app({ name: "addedBy", type: "relationship", relationTo: "staff" }),
  ],
}
