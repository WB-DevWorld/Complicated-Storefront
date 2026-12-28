import { Inject, Injectable, type OnModuleInit } from "@nestjs/common"
import { Engine, engineDone, engineRefused, MAIN, type Pay } from "../engine/index.js"
import { planChanged, Plans } from "../plans/index.js"
import { type BusinessId, Database, Events, type PlaceId, refuse, type StoreId, type Tx } from "../platform/index.js"
import { accountChanged, ReceivingAccounts } from "../receiving/index.js"
import { type BusinessStatus, Registry, Rights, selling, type Store, storeChanged, type StoreKind } from "../registry/index.js"

type Row = { store: StoreId; business: BusinessId; country: string; city: string | null; channel: string | null; stockPlace: string | null; token: string | null; returnTo: string | null; stuck: Record<string, string>; pays: boolean | null }
/** Why customers can't pay. For people, in the order in which a business puts them right. */
export type Missing = "plan" | "account" | "look" | "stopped" | "currency"
const ROW = `store, business, country, city, channel, stock_place as "stockPlace", token, return_to as "returnTo", stuck, pays`
/** These would stand in the platform's own addresses, or make customers think that a store is the platform. */
const NOT_THESE = new Set(["account", "accounts", "admin", "api", "app", "assets", "auth", "blog", "cdn", "customers", "dashboard", "help", "login", "mail", "media", "pay", "payments", "platform", "preview", "shop", "shops", "smtp", "staging", "static", "status", "store", "stores", "support", "test", "www"])
/** AccessLobby's number of a person. Everything else that asks is a program. */
const PERSON = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
/** How many stores a business opens by itself. The platform can still make more for it. */
const mostStores = () => { const n = Number(process.env.OPENING_STORES || 5); return Number.isSafeInteger(n) && n >= 0 ? n : 5 }

/** From an approved business to a store that sells, without us. Each step can be asked for again; nothing is made twice. */
@Injectable()
export class Openings implements OnModuleInit {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Events) private readonly events: Events, @Inject(Registry) private readonly registry: Registry, @Inject(Rights) private readonly rights: Rights, @Inject(Engine) private readonly engine: Engine, @Inject(ReceivingAccounts) private readonly accounts: ReceivingAccounts, @Inject(Plans) private readonly plans: Plans) {}
  onModuleInit() {
    const on = this.events
    on.on(engineDone, "opening", "made", async (tx, x) => { if (x.about === "opening") await this.made(tx, x) })
    on.on(engineRefused, "opening", "refused", async (tx, x) => { if (x.about === "opening") await tx.query("update opening.openings set stuck = stuck || jsonb_build_object($2::text, $3::text) where store = $1", [x.id, x.kind, x.why]) })
    // Whatever decides who is paid, Medusa hears of it. Sellers' places in somebody else's store aren't ours to tell.
    on.on(accountChanged, "opening", "account", (tx, { place }) => this.tellPlace(tx, place))
    on.on(selling, "opening", "selling", (tx, { place }) => this.tellPlace(tx, place))
    on.on(planChanged, "opening", "plan", (tx, { store }) => this.tell(tx, store))
    on.on(storeChanged, "opening", "store", (tx, { store }) => this.tell(tx, store))
  }

  /**
   * The business of a brand in the dashboard, where the platform's owner approves it. Makes it the first time, and
   * brings its names and status up to date after that. `status` is what the brand is there.
   */
  async business(x: { brand: string; name: string; legalName: string | null; country: string; status: BusinessStatus; by: string; /** Everybody who may open its stores, by AccessLobby's number. */ openers: string[] }): Promise<{ business: BusinessId }> {
    const known = { system: "dashboard", kind: "brand", theirs: x.brand }
    // One that never was approved needs no lasting id.
    if (x.status !== "active" && !(await this.registry.known(known))) refuse("This business isn't approved.", 409)
    const { id } = await this.registry.makeBusiness({ name: x.name, legalName: x.legalName, country: x.country, known, by: x.by })
    await this.registry.changeBusiness(id, { name: x.name, legalName: x.legalName, status: x.status, by: x.by })
    await this.db.within({ business: id }, "opening", async (tx) => {
      await tx.query("delete from opening.openers where business = $1 and person <> all($2::uuid[])", [id, x.openers])
      await tx.query("insert into opening.openers (business, person) select $1, unnest($2::uuid[]) on conflict do nothing", [id, x.openers])
    })
    return { business: id }
  }
  /** The store with this short name, only for the business whose it is. */
  async find(business: BusinessId, key: string) { const s = await this.registry.storeByKey(key); return { store: s?.business === business ? { id: s.id, place: s.own } : null } }

  /** Whether this name can still be had. */
  async free(key: string) { return { free: !NOT_THESE.has(key) && !(await this.registry.storeByKey(key)) } }

  /** Begins a store. Asking again with the same short name gives the one that is there. */
  async begin(business: BusinessId, x: { key: string; name: string; kind: StoreKind; plan: string; country?: string; city?: string; by: string }) {
    const of = await this.registry.business(business)
    // One that isn't there and one that isn't theirs sound the same.
    if (!of || !(await this.mayBegin(business, x.by))) return refuse("There is no such business, or you may not open stores for it.", 404)
    if (of.status !== "active") refuse(`This business is ${of.status}.`, 409)
    if (NOT_THESE.has(x.key)) refuse("Choose another short name. The platform uses this one itself.", 409)
    return this.db.within({ business }, "opening", async (tx) => {
      // One at a time for each business, so that nobody opens more than allowed by pressing often.
      await tx.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [`opening ${business}`])
      const all = await this.registry.storesOf(business, tx), had = all.find((s) => s.key === x.key)
      if (had) return { store: had.id, place: had.own, kind: had.kind }
      if (all.filter((s) => s.status !== "closed").length >= mostStores()) refuse("This business has as many stores as it may open by itself. Ask us for more.", 409)
      const store = await this.registry.makeStore({ business, key: x.key, name: x.name, kind: x.kind, by: x.by }, tx)
      await tx.query("insert into opening.openings (store, business, begun_by, country, city) values ($1, $2, $3, $4, $5)", [store.id, business, x.by, x.country ?? of.country, x.city || null])
      await this.plans.choose(business, store.id, { plan: x.plan, by: x.by }, tx)
      // Whoever opens it owns it. The platform's own people reach it anyway, and then the business names its owner later.
      if (PERSON.test(x.by) && !(await this.rights.isPlatform(x.by, tx))) await this.rights.give(x.by, { store: store.id }, { owner: true }, "opening", tx)
      await this.wantChannel(tx, store, null, null)
      return { store: store.id, place: store.own, kind: store.kind }
    })
  }

  private async mayBegin(business: BusinessId, person: string) {
    return this.rights.isOwner(person) || (PERSON.test(person) && (await this.db.within({ business }, "opening", (tx) => tx.query("select 1 from opening.openers where business = $1 and person = $2", [business, person]))).length > 0)
  }

  /** How far it is, for the page. */
  async state(business: BusinessId, id: StoreId) {
    const store = await this.storeOf(business, id), row = await this.rowOf(business, id), { missing } = await this.payOf(store)
    const made = { channel: Boolean(row.channel), key: Boolean(row.token), stockPlace: Boolean(row.stockPlace) }
    return { store: id, place: store.own, key: store.key, name: store.name, kind: store.kind, status: store.status, made, stuck: Object.keys(row.stuck).length > 0, missing, pays: row.pays === true, ready: Object.values(made).every(Boolean) && !missing.length }
  }
  /** For the dashboard's server, which locks the key up for the shop. Null while it isn't made yet. */
  async connection(business: BusinessId, id: StoreId) { await this.storeOf(business, id); const row = await this.rowOf(business, id); return row.token && row.channel ? { token: row.token, channel: row.channel } : null }

  /** Asks Medusa again for what isn't there, after somebody put right what was wrong. */
  async again(business: BusinessId, id: StoreId) {
    const store = await this.storeOf(business, id)
    await this.db.within({ business }, "opening", async (tx) => {
      const row = await this.lock(tx, id)
      if (!row) return refuse("This store wasn't opened here.", 404)
      await this.tell(tx, id)
      if (row.channel) await this.wantRest(tx, row, store)
    })
    return { done: true }
  }

  /** Every store is told to Medusa again, such as with a new signature. */
  async tellAll() {
    const all = await this.db.as("opening", (tx) => tx.query<{ store: StoreId; business: BusinessId }>("select store, business from opening.openings"))
    for (const { store, business } of all) await this.db.within({ business }, "opening", (tx) => this.tell(tx, store))
    return all.length
  }

  /** Opens it to customers, for the first time or after a pause. It says what is missing instead of opening a store where nobody can pay. */
  async open(business: BusinessId, id: StoreId, x: { address: string; by: string }) {
    const now = await this.state(business, id)
    if (now.status === "open") return { status: "open" as const }
    if (!now.ready) refuse(now.stuck ? "Something couldn't be made for this store. We are told, and look at it." : now.missing.length ? WORDS[now.missing[0]!] : "This store is still being made. Try again in a minute.", 409)
    // First, so that Medusa never lets anybody pay who then can't come back.
    await this.db.within({ business }, "opening", (tx) => tx.query("update opening.openings set return_to = $2 where store = $1", [id, `${x.address}/payment/return`]))
    return { status: (await this.registry.changeStore(id, { status: "open", from: ["preparing", "paused"], by: x.by })).status }
  }
  async pause(business: BusinessId, id: StoreId, by: string) { await this.storeOf(business, id); return { status: (await this.registry.changeStore(id, { status: "paused", from: ["open", "paused"], by })).status } }

  /** The platform only: what stops until it looks. Stores where Medusa refused something, and accounts under another name. */
  async waiting() {
    const { stores } = await this.stuck(), { accounts } = await this.accounts.waiting(), of = new Map<BusinessId, { name: string; stores: { key: string; name: string }[]; sells: { place: PlaceId; name: string }[] }>()
    for (const id of new Set([...stores, ...accounts].map((x) => x.business))) of.set(id, { name: (await this.registry.business(id))?.name ?? "", stores: (await this.registry.storesOf(id)).map(({ key, name }) => ({ key, name })), sells: (await this.registry.placesOf(id)).filter((p) => p.host !== id).map(({ id: place, name }) => ({ place, name })) })
    const named = await Promise.all(stores.map(async (s) => ({ key: (await this.registry.store(s.store))?.key ?? "", business: of.get(s.business)!.name, why: Object.values(s.why) })))
    return { stores: named, accounts: accounts.map((a) => ({ id: a.id, bank: a.bank, last: a.last, nameThere: a.nameThere, business: of.get(a.business)!.name, stores: of.get(a.business)!.stores, /** Where it sells in a store of somebody else. */ sells: of.get(a.business)!.sells })) }
  }
  /** The same: only the stores. */
  async stuck() { return { stores: await this.db.as("opening", (tx) => tx.query<{ store: StoreId; business: BusinessId; why: Record<string, string> }>("select store, business, stuck as why from opening.openings where stuck <> '{}' order by begun_at limit 200")) } }

  private async made(tx: Tx, x: { kind: string; id: string; medusa: string; gave: Record<string, string> }) {
    const id = x.id as StoreId, row = await this.lock(tx, id), store = await this.registry.store(id, tx)
    if (!row || !store) return
    await tx.query("update opening.openings set stuck = stuck - $2 where store = $1", [id, x.kind])
    if (x.kind === "channel") {
      await tx.query("update opening.openings set channel = $2 where store = $1", [id, x.medusa])
      if (row.channel) return
      await this.registry.name(id, { system: "medusa", kind: "sales_channel", theirs: x.medusa }, "opening", tx)
      await this.wantRest(tx, row, store)
    } else if (x.kind === "key") await tx.query("update opening.openings set token = $2 where store = $1", [id, x.gave.token])
    else if (x.kind === "stock-place") await tx.query("update opening.openings set stock_place = $2 where store = $1", [id, x.medusa])
  }
  private async wantRest(tx: Tx, row: Row, store: Store) {
    const of = { id: store.id, business: store.business, about: "opening" }
    await this.engine.want(tx, { ...of, kind: "key", facts: {} })
    await this.engine.want(tx, { ...of, kind: "stock-place", facts: { name: store.name, country: row.country.toLowerCase(), city: row.city } })
  }
  private wantChannel(tx: Tx, s: Store, pay: Pay | null, returnTo: string | null) { return this.engine.want(tx, { kind: "channel", id: s.id, business: s.business, about: "opening", facts: { name: s.name, kind: s.kind, pay, returnTo, label: s.key } }) }

  private async tellPlace(tx: Tx, place: PlaceId) { const p = await this.registry.place(place, tx); if (p?.own) await this.tell(tx, p.store) }
  /** Tells Medusa who is paid in this store now. The lock makes the last one to look also the last one to say. */
  private async tell(tx: Tx, id: StoreId) {
    const row = await this.lock(tx, id)
    if (!row) return
    const store = (await this.registry.store(id, tx))!, sells = (await this.registry.place(store.own, tx))!.sells, pay = sells ? (await this.payOf(store, tx)).pay : null
    await tx.query("update opening.openings set pays = $2 where store = $1", [id, Boolean(pay)])
    await this.wantChannel(tx, store, pay, row.returnTo)
  }
  /** Who is paid and what we take, or everything that is missing. Without all of it nobody can pay. */
  private async payOf(store: Store, tx?: Tx): Promise<{ pay: Pay | null; missing: Missing[] }> {
    const to = await this.accounts.accountFor(store.own, undefined, tx), fee = await this.plans.feeFor(store.id, undefined, tx), missing: Missing[] = []
    if (!fee) missing.push("plan")
    if ("why" in to) { missing.push(to.why === "none" ? "account" : to.why); return { pay: null, missing } }
    // Our own companies are paid into the platform's own account, and nothing is taken off.
    const main = to.code === MAIN
    if (fee?.fixed && !main && fee.currency !== to.currency) missing.push("currency")
    if (missing.length || !fee) return { pay: null, missing }
    return { pay: { receiving: to.code, percent: main ? 0 : fee.percent, fixed: main ? 0 : fee.fixed, currency: to.currency }, missing }
  }

  private async lock(tx: Tx, id: StoreId) { return (await tx.query<Row>(`select ${ROW} from opening.openings where store = $1 for update`, [id]))[0] }
  private async rowOf(business: BusinessId, id: StoreId) { return (await this.db.within({ business }, "opening", (tx) => tx.query<Row>(`select ${ROW} from opening.openings where store = $1`, [id])))[0] ?? refuse("This store wasn't opened here.", 404) }
  private async storeOf(business: BusinessId, id: StoreId) { const s = await this.registry.store(id); return s?.business === business ? s : refuse("This business has no such store.", 404) }
}
const WORDS: Record<Missing, string> = {
  plan: "Choose a plan first.", account: "Say first where your money goes: add an account and choose it for this store.", look: "We are looking at your account, because the name on it is another. Customers can pay as soon as that is done.",
  stopped: "Nothing can be sent to your account. Choose another.", currency: "Your plan and your account have different currencies. Choose another plan or account.",
}
