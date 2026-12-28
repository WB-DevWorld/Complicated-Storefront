import { Body, Controller, Header, HttpCode, Inject, Post, UseGuards } from "@nestjs/common"
import { z } from "zod"
import { carryFor, carrySchema, Database, FromDashboard, Shape } from "../platform/index.js"
import { Requests, VIEWS } from "./requests.service.js"
import { requestSchema } from "./shapes.js"
import { Wants, WANT_VIEWS } from "./wants.service.js"
import { MOST_OPEN } from "./wishes.js"

const shop = z.string().regex(/^[a-z0-9-]+$/), id = z.int().positive(), page = z.int().min(1).max(100_000).default(1), sought = z.string().max(500).optional(), ref = z.string().max(100)
const person = z.strictObject({ id, name: z.string().min(1).max(300) }), body = z.record(z.string(), z.unknown())
const shapes = {
  shop: z.strictObject({ shop }), shops: z.strictObject({ shops: z.array(shop).max(1000) }), one: z.strictObject({ shop, ref }),
  list: z.strictObject({ shop, person: id, view: z.enum(VIEWS), find: sought, page }), next: z.strictObject({ shop, person: id, after: ref, view: z.enum(VIEWS) }),
  pulse: z.strictObject({ shop, hours: z.number().positive().nullable() }), act: z.strictObject({ shop, ref, person, body }), taken: z.strictObject({ ids: z.array(z.string().regex(/^\d{1,18}$/)).max(1000) }),
  wants: z.strictObject({ shop, view: z.enum(WANT_VIEWS), find: sought, page, most: z.int().min(1).max(2 * MOST_OPEN) }), wantNext: z.strictObject({ shop, after: z.int(), view: z.enum(WANT_VIEWS) }), want: z.strictObject({ shop, id: z.int() }),
  wantAct: z.strictObject({ shop, id: z.int(), person, body }), writeDown: z.strictObject({ shop, person, country: z.string().regex(/^[a-z]{2}$/), body }),
}
type Of<K extends keyof typeof shapes> = z.infer<(typeof shapes)[K]>

/** Every question is a POST, so that nothing about a customer stands in a log of addresses. */
@Controller("service")
@UseGuards(FromDashboard)
export class ServiceController {
  constructor(@Inject(Requests) private readonly requests: Requests, @Inject(Wants) private readonly wants: Wants, @Inject(Database) private readonly db: Database) {}

  // From the shop's server, through the dashboard.
  @Post("ask") @HttpCode(200) @Header("cache-control", "no-store")
  ask(@Body(new Shape(requestSchema)) ask: z.infer<typeof requestSchema>) { return this.requests.ask(ask) }
  @Post("mails") @HttpCode(200) @Header("cache-control", "no-store")
  mails(@Body(new Shape(shapes.shops)) { shops }: Of<"shops">) { return this.requests.mails(shops) }

  // For staff. The dashboard has checked that they may.
  @Post("requests") @HttpCode(200) @Header("cache-control", "no-store")
  list(@Body(new Shape(shapes.list)) { shop, person, ...asked }: Of<"list">) { return this.requests.list(shop, person, asked) }
  @Post("requests/next") @HttpCode(200) @Header("cache-control", "no-store")
  next(@Body(new Shape(shapes.next)) x: Of<"next">) { return this.requests.next(x.shop, x.person, x.after, x.view) }
  @Post("requests/stands") @HttpCode(200) @Header("cache-control", "no-store")
  stands(@Body(new Shape(shapes.one)) x: Of<"one">) { return this.requests.stands(x.shop, x.ref) }
  @Post("requests/pulse") @HttpCode(200) @Header("cache-control", "no-store")
  pulse(@Body(new Shape(shapes.pulse)) x: Of<"pulse">) { return this.requests.pulse(x.shop, x.hours) }
  @Post("requests/one") @HttpCode(200) @Header("cache-control", "no-store")
  one(@Body(new Shape(shapes.one)) x: Of<"one">) { return this.requests.one(x.shop, x.ref) }
  @Post("requests/act") @HttpCode(200) @Header("cache-control", "no-store")
  act(@Body(new Shape(shapes.act)) x: Of<"act">) { return this.requests.act(x.shop, x.ref, x.person, x.body) }
  @Post("requests/all") @HttpCode(200) @Header("cache-control", "no-store")
  all(@Body(new Shape(shapes.shop)) { shop }: Of<"shop">) { return this.requests.conversations(shop) }

  @Post("wants") @HttpCode(200) @Header("cache-control", "no-store")
  wantList(@Body(new Shape(shapes.wants)) { shop, ...asked }: Of<"wants">) { return this.wants.list(shop, asked) }
  @Post("wants/next") @HttpCode(200) @Header("cache-control", "no-store")
  wantNext(@Body(new Shape(shapes.wantNext)) x: Of<"wantNext">) { return this.wants.next(x.shop, x.after, x.view) }
  @Post("wants/stands") @HttpCode(200) @Header("cache-control", "no-store")
  wantStands(@Body(new Shape(shapes.want)) x: Of<"want">) { return this.wants.stands(x.shop, x.id) }
  @Post("wants/one") @HttpCode(200) @Header("cache-control", "no-store")
  want(@Body(new Shape(shapes.want)) x: Of<"want">) { return this.wants.one(x.shop, x.id) }
  @Post("wants/act") @HttpCode(200) @Header("cache-control", "no-store")
  wantAct(@Body(new Shape(shapes.wantAct)) x: Of<"wantAct">) { return this.wants.act(x.shop, x.id, x.person, x.body) }
  @Post("wants/write-down") @HttpCode(200) @Header("cache-control", "no-store")
  writeDown(@Body(new Shape(shapes.writeDown)) x: Of<"writeDown">) { return this.wants.writeDown(x.shop, x.person, x.country, x.body) }

  // What the dashboard had before, moved once.
  @Post("carry") @HttpCode(200)
  carry(@Body(new Shape(carrySchema)) x: z.infer<typeof carrySchema>) { return carryFor(this.db, "service", ["wants", "requests", "request_messages", "want_lines"])(x) }

  // The dashboard keeps the history.
  @Post("history") @HttpCode(200) @Header("cache-control", "no-store")
  history() { return this.requests.history() }
  @Post("history/taken") @HttpCode(204)
  taken(@Body(new Shape(shapes.taken)) { ids }: Of<"taken">) { return this.requests.taken(ids) }
}
