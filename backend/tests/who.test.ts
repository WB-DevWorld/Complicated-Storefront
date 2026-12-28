import "reflect-metadata"
import { Controller, Module, Post, UseGuards } from "@nestjs/common"
import { NestFactory } from "@nestjs/core"
import { afterAll, beforeAll, expect, it } from "vitest"
import { FromDashboard, Who } from "../src/platform/index.js"

const KEY = "test-only-door-test-only-door-test-only", AMA = "0b7f9a52-6d1c-4a57-9a52-3f0f4f7f1c11"
@Controller()
class Pages {
  @Post("guarded") @UseGuards(FromDashboard) guarded(@Who() who: Who) { return who }
  @Post("forgotten") forgotten(@Who() who: Who) { return who }
}
@Module({ controllers: [Pages] })
class Trial {}

let app: Awaited<ReturnType<typeof NestFactory.create>>, address = ""
beforeAll(async () => { process.env.BACKEND_KEY = KEY; app = await NestFactory.create(Trial, { logger: false }); await app.listen(0, "127.0.0.1"); address = await app.getUrl() })
afterAll(() => app.close())
const ask = async (headers: Record<string, string>, page = "guarded", key = KEY) => { const a = await fetch(`${address}/${page}`, { method: "POST", headers: { authorization: `Bearer ${key}`, ...headers } }); return a.ok ? a.json() : a.status }

it("tells a controller who asks", async () => {
  expect(await ask({ "x-person": AMA, "x-person-proven-at": "2026-12-28T09:00:00.000Z", "x-person-second": "yes" })).toEqual({ id: AMA, provenAt: "2026-12-28T09:00:00.000Z", second: "yes" })
  expect(await ask({ "x-person": AMA })).toEqual({ id: AMA, provenAt: null, second: "unknown" })
})
it("refuses a request that names nobody, or not rightly", async () => {
  for (const wrong of [{}, { "x-person": "" }, { "x-person": "7" }, { "x-person": "ama@example.com" }, { "x-person": `${AMA}, ${AMA}` }, { "x-person": AMA.toUpperCase() }, { "x-person": AMA, "x-person-second": "maybe" }, { "x-person": AMA, "x-person-proven-at": "yesterday" }] as Record<string, string>[]) expect(await ask(wrong), JSON.stringify(wrong)).toBe(401)
})
it("believes nobody but the dashboard, also where the guard was forgotten", async () => {
  for (const page of ["guarded", "forgotten"]) expect(await ask({ "x-person": AMA }, page, "wrong")).toBe(401)
  expect(await ask({ "x-person": AMA }, "forgotten")).toMatchObject({ id: AMA })
})
