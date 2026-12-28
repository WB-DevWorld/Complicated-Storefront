// What a visitor may send, refused before Next.js reads it into memory.
import { createServer, request } from "node:http"
import { type AddressInfo, connect } from "node:net"
import { afterAll, beforeAll, expect, it } from "vitest"
import { ALL, backTo, followBodies, FORM, room } from "@/lib/bodies"

const ask = (url: string, bytes?: number, more: Record<string, string> = {}, held = 0) => room({ method: "POST", url, headers: { ...(bytes === undefined ? {} : { "content-length": String(bytes) }), ...more } }, held)
it("takes every form of a shop, and nothing longer", () => {
  expect(ask("/shop/gh/en/basket/add", 60)).toEqual({ bytes: 60 }); expect(ask("/shop/gh/en/help/send", FORM)).toEqual({ bytes: FORM }); expect(ask("/shop/gh/en/basket/add")).toEqual({ bytes: 0 })
  expect(ask("/shop/gh/en/help/send", FORM + 1)).toEqual({ status: 413 }); expect(ask("/shop/gh/en/help/send", undefined, { "transfer-encoding": "chunked" })).toEqual({ status: 411 })
  expect(room({ method: "GET", url: "/", headers: { "content-length": "5" } }, 0)).toEqual({ status: 413 }); expect(room({ method: "GET", url: "/", headers: {} }, ALL)).toEqual({ bytes: 0 })
})
it("takes a picture only where a customer sends one", () => {
  const picture = 3 * 1024 * 1024
  expect(ask("/shop/gh/en/order/abc/pay/sent", picture)).toEqual({ bytes: picture })
  expect(ask("/shop/gh/en/order/abc/pay/sent", picture + 200_000)).toEqual({ status: 413 }); expect(ask("/shop/gh/en/basket/add?x=/pay/sent", picture)).toEqual({ status: 413 })
  expect(ask("/shop/gh/en/basket/add", 60, {}, ALL)).toEqual({ status: 503 })
})

let took = 0
const server = createServer((q, r) => { q.on("data", (x) => (took += x.length)); q.on("end", () => { if (!r.headersSent) r.end("done") }); q.on("error", () => {}) })
const port = () => (server.address() as AddressInfo).port
beforeAll(async () => { followBodies(300); await new Promise<void>((go) => server.listen(0, "127.0.0.1", go)) })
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
