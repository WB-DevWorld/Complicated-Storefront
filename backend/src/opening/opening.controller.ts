import { Body, Controller, Header, HttpCode, Inject, Post, UseGuards } from "@nestjs/common"
import { z } from "zod"
import { businessId, FromDashboard, idShape, refuse, Shape, storeId, Who } from "../platform/index.js"
import { Rights } from "../registry/index.js"
import { Openings } from "./opening.service.js"

// It becomes a part of an address, so it follows the rules for those.
const by = z.string().min(1).max(200), business = businessId, store = storeId, key = z.string().regex(/^[a-z0-9]([a-z0-9]|-(?!-)){0,38}[a-z0-9]$/)
const shapes = {
  free: z.strictObject({ key }), one: z.strictObject({ business, store }), store: z.strictObject({ store }), stuck: z.strictObject({}),
  // Without a line at its end: a path is put behind it.
  open: z.strictObject({ store, address: z.url({ protocol: /^https$/ }).max(300).regex(/[^/?#]$/).regex(/^[^?#]*$/) }), find: z.strictObject({ business, key }),
  business: z.strictObject({ brand: z.string().regex(/^[1-9]\d{0,9}$/), name: z.string().trim().min(1).max(200), legalName: z.string().trim().max(200).nullable(), country: z.string().regex(/^[A-Z]{2}$/), status: z.enum(["active", "suspended", "closed"]), by, openers: z.array(z.uuid().lowercase()).max(200) }),
  begin: z.strictObject({ business, key, name: z.string().trim().min(1).max(80), kind: z.enum(["single", "marketplace"]), plan: idShape<string>("pln"), country: z.string().regex(/^[A-Z]{2}$/).optional(), city: z.string().trim().max(120).optional() }),
}
type Of<K extends keyof typeof shapes> = z.output<(typeof shapes)[K]>

/**
 * For the dashboard. What somebody does or sees here is decided here, by their rights at the store. Three addresses take no
 * person, because the dashboard's server asks them for itself: business, find and state. Each says why. Add no other like them.
 */
@Controller("opening")
@UseGuards(FromDashboard)
export class OpeningController {
  constructor(@Inject(Openings) private readonly openings: Openings, @Inject(Rights) private readonly rights: Rights) {}
  private ours(who: Who) { if (!this.rights.isOwner(who.id)) refuse("Only the platform's owner does this.", 403) }

  /** The address itself shows as much, so it needs a person and no right. */
  @Post("free") @HttpCode(200)
  free(@Who() _: Who, @Body(new Shape(shapes.free)) x: Of<"free">) { return this.openings.free(x.key) }
  /** Without a person: the server brings a brand up to date whenever it was changed or is needed, also after a program's change. It hears only an id. */
  @Post("business") @HttpCode(200) @Header("cache-control", "no-store")
  business(@Body(new Shape(shapes.business)) x: Of<"business">) { return this.openings.business(x) }
  /** Without a person: the server finds out what a shop is called here, for any page of any colleague. It hears only ids, which open nothing. */
  @Post("find") @HttpCode(200) @Header("cache-control", "no-store")
  find(@Body(new Shape(shapes.find)) x: Of<"find">) { return this.openings.find(x.business, x.key) }
  /** There is no store yet to have a right in. The service looks whether the business named this person as an opener. */
  @Post("begin") @HttpCode(200) @Header("cache-control", "no-store")
  begin(@Who() who: Who, @Body(new Shape(shapes.begin)) { business, ...x }: Of<"begin">) { return this.openings.begin(business, { ...x, by: who.id }) }
  /** Without a person: the page that sets a shop up shows it to every colleague there, most of whom have no right here. It says how far the store is, and no account, price or key. */
  @Post("state") @HttpCode(200) @Header("cache-control", "no-store")
  state(@Body(new Shape(shapes.one)) x: Of<"one">) { return this.openings.state(x.business, x.store) }
  @Post("connection") @HttpCode(200) @Header("cache-control", "no-store")
  async connection(@Who() who: Who, @Body(new Shape(shapes.store)) { store }: Of<"store">) { const { business } = await this.rights.must(who.id, "store.open", { store }); return { connection: await this.openings.connection(business, store) } }
  @Post("open") @HttpCode(200)
  async open(@Who() who: Who, @Body(new Shape(shapes.open)) { store, ...x }: Of<"open">) { const { business } = await this.rights.must(who.id, "store.open", { store }); return this.openings.open(business, store, { ...x, by: who.id }) }
  @Post("pause") @HttpCode(200)
  async pause(@Who() who: Who, @Body(new Shape(shapes.store)) { store }: Of<"store">) { const { business } = await this.rights.must(who.id, "store.open", { store }); return this.openings.pause(business, store, who.id) }

  // The platform's owner only.
  @Post("again") @HttpCode(200)
  again(@Who() who: Who, @Body(new Shape(shapes.one)) x: Of<"one">) { this.ours(who); return this.openings.again(x.business, x.store) }
  @Post("waiting") @HttpCode(200) @Header("cache-control", "no-store")
  waiting(@Who() who: Who, @Body(new Shape(shapes.stuck)) _: Of<"stuck">) { this.ours(who); return this.openings.waiting() }
  @Post("stuck") @HttpCode(200) @Header("cache-control", "no-store")
  stuck(@Who() who: Who, @Body(new Shape(shapes.stuck)) _: Of<"stuck">) { this.ours(who); return this.openings.stuck() }
}
