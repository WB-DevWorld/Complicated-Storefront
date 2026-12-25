import { beforeAll, expect, it } from "vitest"
import type { Storefront } from "@/lib/config"
import type { Line } from "@/lib/medusa"
import { openDraft, sealDraft } from "@/lib/returns"

beforeAll(() => { process.env.SESSION_SECRET = "test-only" })
const shop = { id: "one" } as Storefront, order = (lines: number) => ({ id: "order_1", items: Array.from({ length: lines }, (_, i) => ({ id: `ordli_${String(i).padStart(26, "0")}` })) as Line[] })
const form = (o: ReturnType<typeof order>, note: string, amount = "1") => { const f = new FormData(); f.set("reason", "late"); f.set("note", note); for (const i of o.items) f.set(`r.${i.id}`, amount); f.set("other", "x"); return f }

it("keeps a request that didn't go out for its own order and shop only, and shows nothing of it on the way", () => {
  const o = order(1), sealed = sealDraft(shop, o, form(o, "It\r\nleaks", "0"))!
  expect(openDraft(shop, o, sealed)).toEqual({ fields: { reason: "late", note: "It\nleaks", [`r.${o.items[0]!.id}`]: "0" } })
  expect(openDraft(shop, { id: "order_2" }, sealed)).toBeUndefined(); expect(openDraft({ id: "two" } as Storefront, o, sealed)).toBeUndefined(); expect(openDraft(shop, o, undefined)).toBeUndefined()
  expect(Buffer.from(sealed, "base64url").toString("latin1")).not.toContain("leaks")
})
it("keeps no more than a browser takes, and says when the note is gone", () => {
  const o = order(3), long = sealDraft(shop, o, form(o, "x".repeat(1000)))!, wide = sealDraft(shop, o, form(o, "漏".repeat(1000)))!
  expect(openDraft(shop, o, long)!.fields.note).toHaveLength(1000); expect(long.length).toBeLessThan(3501)
  expect(openDraft(shop, o, wide)).toMatchObject({ noteLost: true, fields: { reason: "late" } }); expect(openDraft(shop, o, wide)!.fields).not.toHaveProperty("note")
  const many = order(200); expect(sealDraft(shop, many, form(many, ""))).toBeUndefined(); expect(sealDraft(shop, many, form(many, "x", "0"))).toBeDefined()
})
