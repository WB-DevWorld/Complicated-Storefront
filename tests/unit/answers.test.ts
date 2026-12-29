// Staff's answers on their way to customers, while the dashboard's own answers get lost: each email goes out once, and the dashboard hears of it in the end.
import { beforeEach, expect, it, vi } from "vitest"

const box = vi.hoisted(() => ({ sent: [] as string[], how: "take" as "take" | "refuse" | "cut" }))
vi.mock("@/order-email/post", () => ({
  notSent: (error: unknown) => (error as { sure?: boolean }).sure === true,
  post: async (_: unknown, __: unknown, key: string) => { if (box.how === "refuse") throw Object.assign(new Error("refused"), { sure: true }); box.sent.push(key); if (box.how === "cut") throw new Error("the line dropped") },
}))
const shop = { id: "north", name: "North", support: { on: true, list: true }, orderEmails: {}, publicOrigin: "https://north.test", publicPath: "", defaultLanguage: "en" }
vi.mock("@/lib/config", () => ({ anyStorefront: async () => shop, live: {}, publicBase: () => "https://north.test", secret: (name: string) => { const value = process.env[name]; if (!value) throw new Error(`${name} is not set`); return value }, storefronts: () => [shop] }))
process.env.SETTINGS_URL = "http://dashboard.test"; process.env.SETTINGS_KEY = "k"; process.env.SESSION_SECRET = "a-secret-for-these-tests-only-0123456789"
const { answersRound } = await import("@/lib/requests")

/** The dashboard, as dashboard/src/requests.ts keeps it. `lose`: it does what was asked, and its answer never arrives. */
const desk = { mail: "waiting", same: null as string | null, lose: [] as string[], refuse: 0, asked: [] as string[] }
vi.stubGlobal("fetch", async (_: unknown, init: RequestInit) => {
  if (!init.body) return Response.json({ mails: desk.mail === "waiting" ? [{ message: 1, shop: "north", ref: "ABCDEFGH", to: "ama@example.test", name: "Ama", lang: "en", country: "gh", words: "Yes." }] : [], awaited: [] })
  const x = JSON.parse(String(init.body)) as { do: "take" | "mailed"; by: string; sent?: boolean }; desk.asked.push(x.do)
  if (desk.refuse) return new Response(null, { status: desk.refuse })
  const yes = x.do === "take" ? desk.mail === "waiting" || (desk.mail === "sending" && desk.same === x.by) : (desk.mail === "sending" || (x.sent === true && desk.mail === "waiting")) && desk.same === x.by
  if (yes) { desk.mail = x.do === "take" ? "sending" : x.sent ? "sent" : "failed"; if (x.do === "take") desk.same = x.by }
  if (desk.lose[0] === x.do) { desk.lose.shift(); throw new DOMException("too slow", "TimeoutError") }
  return Response.json({ talk: null, yes })
})
beforeEach(() => { vi.spyOn(console, "error").mockImplementation(() => {}); Object.assign(box, { sent: [], how: "take" }); Object.assign(desk, { mail: "waiting", same: null, lose: [], refuse: 0, asked: [] }) })
const rounds = async (n: number) => { for (let i = 0; i < n; i++) await answersRound() }

it("sends it once and says so", async () => { await rounds(3); expect(box.sent).toEqual(["answer|north|1"]); expect(desk.mail).toBe("sent"); expect(desk.asked).toEqual(["take", "mailed"]) })
it("asks again when it never heard whether it may send it", async () => { desk.lose = ["take", "take"]; await rounds(1); expect(box.sent).toEqual([]); expect(desk.mail).toBe("sending"); await rounds(4); expect(box.sent).toHaveLength(1); expect(desk.mail).toBe("sent") })
it("says again that it was sent, and doesn't send it again", async () => { desk.lose = ["mailed", "mailed"]; await rounds(5); expect(box.sent).toHaveLength(1); expect(desk.mail).toBe("sent"); expect(desk.asked).toEqual(["take", "mailed", "mailed", "mailed"]) })
it("also not when staff pressed “Send it again” before the news came", async () => { desk.lose = ["mailed"]; await rounds(1); desk.mail = "waiting"; await rounds(3); expect(box.sent).toHaveLength(1); expect(desk.mail).toBe("sent") })
it("leaves it to the server that has it by now", async () => { desk.lose = ["take"]; await rounds(1); desk.same = "another"; await rounds(3); expect(box.sent).toEqual([]); expect(desk.asked).toEqual(["take", "take"]) })
it("never repeats one that may have gone out", async () => { box.how = "cut"; await rounds(4); expect(box.sent).toHaveLength(1); expect(desk.mail).toBe("sending"); expect(desk.asked).toEqual(["take"]) })
it("says that one didn't go out, until it is heard", async () => { box.how = "refuse"; desk.lose = ["mailed"]; await rounds(3); expect(desk.mail).toBe("failed") })
it("says so when the letter itself could not be written", async () => { const kept = process.env.SESSION_SECRET; delete process.env.SESSION_SECRET; await rounds(2); process.env.SESSION_SECRET = kept; expect(box.sent).toEqual([]); expect(desk.mail).toBe("failed") })
it("stops asking when it is refused", async () => { desk.refuse = 404; await rounds(1); desk.mail = "sent"; await rounds(2); expect(desk.asked).toEqual(["take"]) })
