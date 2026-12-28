import { Body, Controller, Header, HttpCode, Inject, Post, UseGuards } from "@nestjs/common"
import { z } from "zod"
import { businessId, freshly, FromDashboard, idShape, placeId, refuse, Shape, Who } from "../platform/index.js"
import { Rights } from "../registry/index.js"
import { ReceivingAccounts } from "./receiving.service.js"

const business = businessId, place = placeId, currency = z.string().regex(/^[A-Z]{3}$/), id = idShape<string>("rcv")
// Spaces and lines that people type inside a number are taken out.
const account = z.string().max(40).transform((x) => x.replace(/[\s-]/g, "")).pipe(z.string().regex(/^\d{8,20}$/)), number = { currency, bank: z.string().min(1).max(20), account }
const shapes = {
  banks: z.strictObject({ currency }), look: z.strictObject({ place, ...number }), add: z.strictObject({ place, ...number, nameThere: z.string().min(1).max(300) }),
  list: z.strictObject({ place }), choose: z.strictObject({ place, account: id, tell: z.strictObject({ shop: z.string().trim().min(1).max(120), key: z.string().regex(/^[a-z0-9-]{1,40}$/), emails: z.array(z.email().max(254)).max(50) }).optional() }), takeBack: z.strictObject({ place }),
  main: z.strictObject({ business, currency }), status: z.strictObject({ business, account: id, status: z.enum(["usable", "stopped"]) }), waiting: z.strictObject({}),
}
type Of<K extends keyof typeof shapes> = z.output<(typeof shapes)[K]>

/**
 * For the dashboard, in the name of a person. What they may do is decided here, by their rights at the place whose money it is.
 * All of it is a POST, so that no number stands in a log of addresses.
 */
@Controller("receiving")
@UseGuards(FromDashboard)
export class ReceivingController {
  constructor(@Inject(ReceivingAccounts) private readonly accounts: ReceivingAccounts, @Inject(Rights) private readonly rights: Rights) {}
  private ours(who: Who) { if (!this.rights.isOwner(who.id)) refuse("Only the platform's owner does this.", 403) }

  // Adding and choosing also need that the person has just proven who they are. Looking and taking back a change don't.
  /** The same for everybody, so it needs a person and no right. */
  @Post("banks") @HttpCode(200)
  async banks(@Who() _: Who, @Body(new Shape(shapes.banks)) x: Of<"banks">) { return { banks: await this.accounts.banks(x.currency) } }
  @Post("look") @HttpCode(200) @Header("cache-control", "no-store")
  async look(@Who() who: Who, @Body(new Shape(shapes.look)) { place, ...x }: Of<"look">) { const { business } = await this.rights.must(who.id, "account.change", { place }); return this.accounts.look(business, x) }
  @Post("add") @HttpCode(200) @Header("cache-control", "no-store")
  async add(@Who() who: Who, @Body(new Shape(shapes.add)) { place, ...x }: Of<"add">) { const { business } = await this.rights.must(who.id, "account.change", { place }); freshly(who); return this.accounts.add(business, { ...x, by: who.id }) }
  @Post("list") @HttpCode(200) @Header("cache-control", "no-store")
  async list(@Who() who: Who, @Body(new Shape(shapes.list)) { place }: Of<"list">) { const { business } = await this.rights.must(who.id, "account.see", { place }); return this.accounts.list(business, place) }
  @Post("choose") @HttpCode(200) @Header("cache-control", "no-store")
  async choose(@Who() who: Who, @Body(new Shape(shapes.choose)) { place, ...x }: Of<"choose">) { const { business } = await this.rights.must(who.id, "account.change", { place }); freshly(who); return this.accounts.choose(business, place, { ...x, by: who.id }) }
  @Post("take-back") @HttpCode(200) @Header("cache-control", "no-store")
  async takeBack(@Who() who: Who, @Body(new Shape(shapes.takeBack)) { place }: Of<"takeBack">) { const { business } = await this.rights.must(who.id, "account.change", { place }); return this.accounts.takeBack(business, place, who.id) }

  // The platform's owner only.
  @Post("main") @HttpCode(200) @Header("cache-control", "no-store")
  main(@Who() who: Who, @Body(new Shape(shapes.main)) { business, ...x }: Of<"main">) { this.ours(who); return this.accounts.addMain(business, { ...x, by: who.id }) }
  @Post("status") @HttpCode(200) @Header("cache-control", "no-store")
  status(@Who() who: Who, @Body(new Shape(shapes.status)) { business, account, ...x }: Of<"status">) { this.ours(who); return this.accounts.setStatus(business, account, { ...x, by: who.id }) }
  @Post("waiting") @HttpCode(200) @Header("cache-control", "no-store")
  waiting(@Who() who: Who, @Body(new Shape(shapes.waiting)) _: Of<"waiting">) { this.ours(who); return this.accounts.waiting() }
}
