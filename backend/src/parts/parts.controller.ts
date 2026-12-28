import { Body, Controller, Header, HttpCode, Inject, Post, UseGuards } from "@nestjs/common"
import { z } from "zod"
import { businessId, FromDashboard, idShape, placeId, Shape, storeId } from "../platform/index.js"
import { Parts, VIEWS } from "./parts.service.js"

const whom = z.strictObject({ business: businessId, store: storeId.optional(), place: placeId.optional() }), person = z.strictObject({ id: z.int().positive(), name: z.string().min(1).max(300) })
const part = idShape("prt"), minor = z.int().min(0).max(1e12), short = z.string().trim().min(1).max(200).nullable(), lines = z.array(z.strictObject({ line: z.string().min(1).max(100), pieces: z.int().min(1).max(1e6) })).min(1).max(200)
const shapes = {
  list: z.strictObject({ whom, view: z.enum(VIEWS), page: z.int().min(1).max(100_000).default(1) }), one: z.strictObject({ whom, part }), troubles: z.strictObject({ whom: whom.required({ store: true }) }),
  send: z.strictObject({ whom, part, person, lines, carrier: short, tracking: short }), arrived: z.strictObject({ whom, parcel: idShape("pcl"), person }), cameBack: z.strictObject({ whom, parcel: idShape("pcl"), person, why: z.string().trim().min(1).max(300) }),
  askReturn: z.strictObject({ whom, part, person, lines, reason: z.enum(["mind", "faulty", "wrong", "damaged", "other"]) }), decide: z.strictObject({ whom, return: idShape("rtn"), person, to: z.enum(["agree", "refuse", "withdraw"]), answer: z.string().trim().min(1).max(1000).nullable() }), received: z.strictObject({ whom, return: idShape("rtn"), person, delivery: z.boolean() }),
  refund: z.strictObject({ whom, part, person, goods: minor, delivery: minor }), cancel: z.strictObject({ whom, part, person, lines: lines.optional() }), claim: z.strictObject({ whom, part, person, refund: z.string().min(1).max(100) }),
  days: z.strictObject({ whom: z.strictObject({ business: businessId, store: storeId }), person, days: z.int().min(0).max(365) }), taken: z.strictObject({ ids: z.array(z.string().regex(/^\d{1,18}$/)).max(1000) }),
}
type Of<K extends keyof typeof shapes> = z.infer<(typeof shapes)[K]>

/** For sellers and a store's staff, through the dashboard. It has checked that the person may, and names in `whom` what they may see. */
@Controller("parts")
@UseGuards(FromDashboard)
export class PartsController {
  constructor(@Inject(Parts) private readonly parts: Parts) {}

  @Post("list") @HttpCode(200) @Header("cache-control", "no-store")
  list(@Body(new Shape(shapes.list)) { whom, ...x }: Of<"list">) { return this.parts.list(whom, x) }
  @Post("one") @HttpCode(200) @Header("cache-control", "no-store")
  one(@Body(new Shape(shapes.one)) x: Of<"one">) { return this.parts.one(x.whom, x.part) }
  @Post("troubles") @HttpCode(200) @Header("cache-control", "no-store")
  troubles(@Body(new Shape(shapes.troubles)) x: Of<"troubles">) { return this.parts.troubles(x.whom) }

  @Post("send") @HttpCode(200)
  send(@Body(new Shape(shapes.send)) { whom, part, person, ...x }: Of<"send">) { return this.parts.send(whom, part, person, x) }
  @Post("arrived") @HttpCode(200)
  arrived(@Body(new Shape(shapes.arrived)) x: Of<"arrived">) { return this.parts.arrived(x.whom, x.parcel, x.person) }
  @Post("came-back") @HttpCode(200)
  cameBack(@Body(new Shape(shapes.cameBack)) x: Of<"cameBack">) { return this.parts.cameBack(x.whom, x.parcel, x.person, x.why) }

  @Post("returns/ask") @HttpCode(200)
  askReturn(@Body(new Shape(shapes.askReturn)) { whom, part, person, ...x }: Of<"askReturn">) { return this.parts.askReturn(whom, part, person, x) }
  @Post("returns/decide") @HttpCode(200)
  decide(@Body(new Shape(shapes.decide)) { whom, return: id, person, ...x }: Of<"decide">) { return this.parts.decideReturn(whom, id, person, x) }
  @Post("returns/received") @HttpCode(200)
  received(@Body(new Shape(shapes.received)) { whom, return: id, person, ...x }: Of<"received">) { return this.parts.receivedReturn(whom, id, person, x) }

  @Post("refund") @HttpCode(200)
  refund(@Body(new Shape(shapes.refund)) { whom, part, person, ...x }: Of<"refund">) { return this.parts.refund(whom, part, person, x) }
  @Post("cancel") @HttpCode(200)
  cancel(@Body(new Shape(shapes.cancel)) x: Of<"cancel">) { return this.parts.cancel(x.whom, x.part, x.person, x.lines) }
  @Post("claim") @HttpCode(200)
  claim(@Body(new Shape(shapes.claim)) x: Of<"claim">) { return this.parts.claim(x.whom, x.refund, x.part, x.person) }
  @Post("return-days") @HttpCode(200)
  days(@Body(new Shape(shapes.days)) x: Of<"days">) { return this.parts.setReturnDays(x.whom, x.person, x.days) }

  @Post("history") @HttpCode(200) @Header("cache-control", "no-store")
  history() { return this.parts.history() }
  @Post("history/taken") @HttpCode(204)
  taken(@Body(new Shape(shapes.taken)) { ids }: Of<"taken">) { return this.parts.taken(ids) }
}
