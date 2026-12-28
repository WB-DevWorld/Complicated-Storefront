// What a visitor may send, refused before Next.js reads it into memory.
import { createServer, request } from "node:http"
import { type AddressInfo, connect } from "node:net"
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest"
import { ALL, backTo, EACH, followBodies, FORM, PICTURES, room, senderOf } from "@/lib/bodies"
import { type Storefront, storefronts } from "@/lib/config"

const ask = (url: string, bytes?: number, more: Record<string, string> = {}, held = {}) => room({ method: "POST", url, headers: { ...(bytes === undefined ? {} : { "content-length": String(bytes) }), ...more } }, { all: 0, pictures: 0, theirs: 0, ...held })
it("takes every form of a shop, and nothing longer", () => {
  expect(ask("/shop/gh/en/basket/add", 60)).toEqual({ bytes: 60 }); expect(ask("/shop/gh/en/help/send", FORM)).toEqual({ bytes: FORM }); expect(ask("/shop/gh/en/basket/add")).toEqual({ bytes: 0 })
  expect(ask("/shop/gh/en/help/send", FORM + 1)).toEqual({ status: 413 }); expect(ask("/shop/gh/en/help/send", undefined, { "transfer-encoding": "chunked" })).toEqual({ status: 411 })
  expect(room({ method: "GET", url: "/", headers: { "content-length": "5" } }, { all: 0, pictures: 0, theirs: 0 })).toEqual({ status: 413 }); expect(room({ method: "GET", url: "/", headers: {} }, { all: ALL, pictures: PICTURES, theirs: EACH })).toEqual({ bytes: 0 })
})
it("takes a picture only where a customer sends one", () => {
  const picture = 3 * 1024 * 1024
  expect(ask("/shop/gh/en/order/abc/pay/sent", picture)).toEqual({ bytes: picture })
  expect(ask("/shop/gh/en/order/abc/pay/sent", picture + 200_000)).toEqual({ status: 413 }); expect(ask("/shop/gh/en/basket/add?x=/pay/sent", picture)).toEqual({ status: 413 })
  const wrong = "/shop/gh/en/account/orders/order_1/seller/prt_1/pictures"; expect(ask(wrong, picture)).toEqual({ bytes: picture }); expect(ask(wrong, picture + 200_000)).toEqual({ status: 413 }); expect(ask(wrong.replace("pictures", "send"), picture)).toEqual({ status: 413 }); expect(backTo(wrong)).toBe("/shop/gh/en/account/orders/order_1/seller/prt_1?error=to_seller_picture")
  expect(ask("/shop/gh/en/basket/add", 60, {}, { all: ALL })).toEqual({ status: 503 })
})
it("keeps room for forms beside pictures, and for others beside one visitor", () => {
  const picture = 3 * 1024 * 1024, sent = "/shop/gh/en/order/abc/pay/sent"
  expect(ask(sent, picture, {}, { all: PICTURES, pictures: PICTURES })).toEqual({ status: 503 }); expect(ask("/shop/gh/en/help/send", FORM, {}, { all: PICTURES, pictures: PICTURES })).toEqual({ bytes: FORM })
  // Three pictures at once from one address, and not a fourth.
  expect(ask(sent, picture, {}, { theirs: 2 * picture })).toEqual({ bytes: picture }); expect(ask(sent, picture, {}, { theirs: 3 * picture })).toEqual({ status: 503 })
})
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs() })
it("counts a visitor by an address that they can't write themselves", async () => {
  vi.stubEnv("STOREFRONTS_FILE", "config/test.json")
  const shop = storefronts().find((s) => !s.edgeKeyEnv && s.hosts.length)!, host = shop.hosts[0]!, url = `${shop.publicPath}/vitals`
  vi.stubEnv("ADDRESS_FROM", "router")
  expect(senderOf({ url, headers: { host, "x-forwarded-for": "192.0.2.9, 192.0.2.1", "x-client-ip": "192.0.2.8" } })).toBe("192.0.2.1")
  // Who came through the website in front is known by its key. All who come without it share one count.
  const behind: Storefront = { ...shop, edgeKeyEnv: "TRY_EDGE_KEY" }
  vi.stubEnv("TRY_EDGE_KEY", "right"); vi.spyOn(await import("@/lib/config"), "storefronts").mockReturnValue([behind])
  expect(senderOf({ url, headers: { host, "x-edge-key": "right", "x-client-ip": "192.0.2.1" } })).toBe("192.0.2.1")
  expect(senderOf({ url, headers: { host, "x-edge-key": "wrong", "x-client-ip": "192.0.2.1" } })).toBe("nowhere"); expect(senderOf({ url, headers: { host: "unknown.example" } })).toBe("nowhere")
})

let took = 0
const server = createServer((q, r) => { q.on("data", (x) => (took += x.length)); q.on("end", () => { if (!r.headersSent) r.end("done") }); q.on("error", () => {}) })
const port = () => (server.address() as AddressInfo).port
beforeAll(async () => { followBodies(300, ({ headers }) => { if (headers["x-who"] === "broken") throw new Error("no key"); return (headers["x-who"] as string) ?? null }); await new Promise<void>((go) => server.listen(0, "127.0.0.1", go)) })
afterAll(() => { server.closeAllConnections(); server.close() })
const send = (size: number, path = "/") => new Promise<number | string>((done) => { const r = request({ port: port(), host: "127.0.0.1", path, method: "POST", headers: { "content-length": size } }, (a) => { a.resume(); done(a.headers.location ?? a.statusCode!) }); r.on("error", (e) => done((e as { code?: string }).code!)); r.end(Buffer.alloc(size)) })
it("answers a form, and closes on whoever sends too much or never finishes", async () => {
  expect(await send(500)).toBe(200)
  expect(backTo("//other.example/order/abc/pay/sent")).toBe("/other.example/order/abc/pay?error=momo_large")
  // The app behind never hears of it, and the browser still gets an answer it can read.
  expect(await send(5_000_000)).toBe(413); expect(took).toBe(500)
  expect(await send(5_000_000, "/shop/gh/en/order/abc/pay/sent")).toBe("/shop/gh/en/order/abc/pay?error=momo_large"); expect(took).toBe(500)
  const slow = connect(port(), "127.0.0.1"), closed = new Promise((go) => slow.on("close", go)); slow.on("error", () => {})
  slow.write("POST / HTTP/1.1\r\nhost: x\r\ncontent-length: 5000\r\n\r\nhalf"); await closed
  // What those held is free again.
  expect(await send(500)).toBe(200)
})
it("lets one visitor's unfinished pictures stop nobody else", async () => {
  const start = (who: string) => new Promise<{ status: number; end: () => void }>((done) => {
    const line = connect(port(), "127.0.0.1"), end = () => line.destroy(); line.on("error", () => {})
    line.on("data", (x) => done({ status: Number(String(x).split(" ")[1]), end }))
    line.write(`POST /shop/gh/en/order/abc/pay/sent HTTP/1.1\r\nhost: x\r\nx-who: ${who}\r\ncontent-length: 3200000\r\n\r\nhalf`); setTimeout(() => done({ status: 0, end }), 450)
  })
  const theirs = await Promise.all(Array.from({ length: 15 }, () => start("one")))
  expect(theirs.filter((x) => x.status === 0)).toHaveLength(3)
  const other = await start("two"); expect(other.status).toBe(0); expect(await send(500)).toBe(200)
  for (const x of [...theirs, other]) x.end()
  await new Promise((go) => setTimeout(go, 50))
  // Everything they held is free again. A shop whose key is missing doesn't end the process.
  const again = await start("one"); expect(again.status).toBe(0); again.end(); const broken = await start("broken"); expect(broken.status).toBe(0); broken.end()
})
