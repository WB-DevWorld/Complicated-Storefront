import { Body, Controller, Header, HttpCode, Inject, Post, UseGuards } from "@nestjs/common"
import { z } from "zod"
import { Database, FromDashboard, refuse, Shape } from "../platform/index.js"
import { sendersNow } from "./senders.js"

/** The same as the shop's (src/settings/order-email.ts), which says what each part is. */
const mail = z.strictObject({
  key: z.string().regex(/^[\w|-]{1,300}$/), shop: z.string().regex(/^[a-z0-9-]+$/), address: z.string().max(320).regex(/^[^\s<>]+@[^\s<>]+$/),
  subject: z.string().min(1).max(1000), text: z.string().min(1).max(1_000_000), html: z.string().min(1).max(3_000_000), since: z.iso.datetime(),
})
const kept = (m: { shop: string; key: string }) => `shop|${m.shop}|${m.key}`
/** The key that the shop itself gives the message its number by. Every other message's key is its own. */
export const shopsOwn = (m: { shop: string; key: string }) => { const before = kept({ shop: m.shop, key: "" }); return m.key.startsWith(before) ? m.key.slice(before.length) : m.key }

/** Automatic emails that a shop wrote and that go out from here, through the dashboard. */
@Controller("messages")
@UseGuards(FromDashboard)
export class MessagesController {
  constructor(@Inject(Database) private readonly db: Database) {}

  /** Kept once, however often it comes. Without a sender for the shop it is refused, so that nobody believes it will go out. */
  @Post("add") @HttpCode(200) @Header("cache-control", "no-store")
  async add(@Body(new Shape(mail)) m: z.infer<typeof mail>) {
    if (!sendersNow().has(m.shop)) refuse("The back end has no sender for this shop, so it sends nothing", 409)
    await this.db.as("messages", (tx) => tx.query("insert into messages.mails (key, shop, address, subject, words, html, automatic, made_at) values ($1, $2, $3, $4, $5, $6, true, least(now(), $7)) on conflict (key) do nothing", [kept(m), m.shop, m.address, m.subject, m.text, m.html, m.since]))
    return { kept: true }
  }
}
