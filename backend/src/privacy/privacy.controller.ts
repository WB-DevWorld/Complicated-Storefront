import { Body, Controller, Header, HttpCode, Inject, Post, UseGuards } from "@nestjs/common"
import { z } from "zod"
import { FromDashboard, Shape, Who } from "../platform/index.js"
import { KEEPERS, Privacy } from "./privacy.service.js"

const of = z.strictObject({
  shop: z.string().regex(/^[a-z0-9-]+$/).nullable(), emails: z.array(z.email().max(254)).max(5), phones: z.array(z.string().max(40).regex(/^[+\d][\d\s().-]*$/)).max(5),
  person: z.string().regex(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/).nullable(),
}).refine((x) => x.emails.length + x.phones.length > 0 || x.person !== null, "An email, a phone number or a person's number")
const by = z.strictObject({ id: z.int().positive(), name: z.string().min(1).max(300) })
const shapes = { find: z.strictObject({ of }), erase: z.strictObject({ of, by, prints: z.strictObject(Object.fromEntries(KEEPERS.map((k) => [k, z.string().regex(/^[0-9a-f]{64}$/)])) as Record<(typeof KEEPERS)[number], z.ZodString>) }) }

/** Only for the platform's owner. Every question is a POST, so that nobody's email stands in a log of addresses. */
@Controller("privacy")
@UseGuards(FromDashboard)
export class PrivacyController {
  constructor(@Inject(Privacy) private readonly privacy: Privacy) {}
  @Post("find") @HttpCode(200) @Header("cache-control", "no-store")
  find(@Who() who: Who, @Body(new Shape(shapes.find)) x: z.infer<typeof shapes.find>) { return this.privacy.find(who.id, x.of) }
  @Post("erase") @HttpCode(200) @Header("cache-control", "no-store")
  erase(@Who() who: Who, @Body(new Shape(shapes.erase)) x: z.infer<typeof shapes.erase>) { return this.privacy.erase(who.id, x.of, x.prints, x.by) }
}
