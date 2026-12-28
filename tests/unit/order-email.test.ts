import { mkdtempSync, readdirSync, utimesSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { expect, it, vi } from "vitest"
import { once } from "@/order-email/once"
import { allOwed, LATE, type Owed, owe, owedRound, settle } from "@/order-email/owed"
import { publish } from "../../deploy/release.mjs"
import { render, shopsOf } from "../../deploy/render.mjs"

const folder = () => mkdtempSync(join(tmpdir(), "marks-")), MINUTE = 60_000
it("sends one email when two copies of the shop are asked at once, and remembers after a restart", async () => {
  const at = folder(); let sent = 0
  const send = async () => { await new Promise((r) => setTimeout(r, 30)); sent++; return true }, ask = () => once("north|order_1", send, Date.now(), at)
  expect((await Promise.all([ask(), ask(), ask()])).sort()).toEqual(["busy", "busy", "sent"])
  expect(await ask()).toBe("sent"); expect(sent).toBe(1)
  // Nothing in the folder says which order it was.
  expect(readdirSync(at)).toEqual([expect.stringMatching(/^[0-9a-f]{64}$/)])
})
it("does the same in memory, for a shop without the folder", async () => {
  let sent = 0
  const ask = (now: number) => once("north|order_1", async () => { await new Promise((r) => setTimeout(r, 10)); sent++; return true }, now, "")
  expect((await Promise.all([ask(0), ask(0)])).sort()).toEqual(["busy", "sent"]); expect(await ask(1)).toBe("sent"); expect(sent).toBe(1)
})
it("tries again only after an email that surely did not go out", async () => {
  const at = folder(), ask = (send: () => Promise<boolean>) => once("k", send, Date.now(), at)
  expect(await ask(async () => false)).toBe("failed"); await expect(ask(async () => { throw new Error("away") })).rejects.toThrow("away")
  expect(await ask(async () => true)).toBe("sent"); expect(await ask(async () => { throw new Error("a second email") })).toBe("sent")
})
it("never tries again when a copy stopped in the middle, and forgets after a day", async () => {
  const at = folder(); let sent = 0
  const ask = () => once("k", async () => { sent++; return true }, Date.now(), at)
  await ask(); const [name = ""] = readdirSync(at), file = join(at, name), age = (ms: number) => utimesSync(file, new Date(Date.now() - ms), new Date(Date.now() - ms))
  writeFileSync(file, ""); expect(await ask()).toBe("busy")
  age(5 * MINUTE); expect(await ask()).toBe("sent"); expect(sent).toBe(1)
  age(25 * 60 * MINUTE); expect(await ask()).toBe("sent"); expect(sent).toBe(2)
})
it.each(["", "folder"])("keeps what it still has to hand over until it is done or too old, and one shop's fault doesn't hold up another (%s)", async (kind) => {
  const at = kind && folder(), said = vi.spyOn(console, "error").mockImplementation(() => {}); vi.stubEnv("ORDER_EMAIL_MARKS", at)
  const now = Date.now(), o = (shop: string, id: string, ago = 0, more: Partial<Owed> = {}): Owed => ({ shop, id, from: "customer", at: now - ago, ...more })
  // Asked for again, the first time counts. Goods that stand ready are another email.
  await owe(o("north", "1", 5 * MINUTE)); expect((await owe(o("north", "1"))).at).toBe(now - 5 * MINUTE); await owe(o("north", "1", 0, { parcel: "ful_1", from: { channel: "sc" } })); expect(await allOwed()).toHaveLength(2)
  for (let i = 2; i < 12; i++) await owe(o("north", String(i))); await owe(o("south", "1")); await owe(o("south", "old", LATE + MINUTE))
  // A note that was cut short, and a mark, are no notes.
  if (at) { writeFileSync(join(at, "x.owed"), '{"shop":'); writeFileSync(join(at, "a".repeat(64)), "") }
  const asked: string[] = []; await owedRound(async (x) => { asked.push(x.shop); if (x.shop === "south") await settle(x); return x.shop === "south" }, now)
  expect(asked.sort()).toEqual(["north", "north", "south"]); expect((await allOwed()).every((x) => x.shop === "north")).toBe(true); expect(await allOwed()).toHaveLength(12)
  expect(said.mock.calls.map(([x]) => JSON.parse(x as string))).toEqual([{ event: "order_email_too_old", storefront: "south", order: "old" }])
  for (const x of await allOwed()) await settle(x); vi.unstubAllEnvs(); said.mockRestore()
})
it("sends nothing when the marks can't be kept", async () => {
  let sent = 0
  await expect(once("k", async () => { sent++; return true }, Date.now(), join(folder(), "missing"))).rejects.toThrow(/ENOENT/); expect(sent).toBe(0)
})

it("gives both copies one folder, and only when a shop sends order emails", () => {
  const copies = publish(publish({}, "1".repeat(40), "x:1"), "2".repeat(40), "x:2")
  expect(render("production", copies)).not.toMatch(/volumes:|ORDER_EMAIL_MARKS/)
  const mails = render("production", copies, shopsOf("production").map((s: object) => ({ ...s, orderEmails: { passwordEnv: "ORDER_MAIL_PASSWORD" } })))
  expect(mails).toContain('  volumes: ["order-email-marks:/marks"]\n'); expect(mails).toContain("    ORDER_EMAIL_MARKS: /marks\n"); expect(mails).toMatch(/^volumes:\n {2}order-email-marks:$/m); expect(mails).not.toMatch(/@[A-Z]+@/)
})
