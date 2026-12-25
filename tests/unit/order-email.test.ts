import { mkdtempSync, readdirSync, utimesSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { expect, it } from "vitest"
import { once } from "@/order-email/once"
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
