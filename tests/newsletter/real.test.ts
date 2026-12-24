// The sign-up with the real list software: the built shop, listmonk as deploy/newsletter sets it up, and a pretend
// mail server. No email leaves the computer. It needs LISTMONK (the program, 6.2.0) and TEST_DATABASE_URL.
import { type ChildProcess, execFileSync, spawn } from "node:child_process"
import net from "node:net"
import { afterAll, beforeAll, expect, it } from "vitest"
import { site, startShop, visitor } from "../web/start"

const AT = "http://127.0.0.1:9180", SMTP = 9181, KEY = "test-only-shop-key", page = "/shop/gh/en/newsletter"
const server = new URL(process.env.TEST_DATABASE_URL ?? "postgres://postgres@127.0.0.1:5544/postgres"), name = `newsletter_test_${process.pid}`
const database = Object.assign(new URL(server), { pathname: `/${name}` }).href
const sql = (line: string, on = database) => execFileSync("psql", ["-X", on, "-Atqc", line]).toString().trim()
const env = { ...process.env, LISTMONK_app__address: "127.0.0.1:9180", LISTMONK_db__host: server.hostname, LISTMONK_db__port: server.port, LISTMONK_db__user: server.username, LISTMONK_db__password: server.password || "none", LISTMONK_db__database: name, LISTMONK_db__ssl_mode: "disable", LISTMONK_ADMIN_USER: "owner", LISTMONK_ADMIN_PASSWORD: "test-only-password" }
const listmonk = process.env.LISTMONK!
const setUp = () => execFileSync("psql", ["-X", "-q", database, ...Object.entries({ url: "https://news.north.test", from: "North <news@north.test>", lists: "1000=North,1001=Other", shop_key: KEY, per_day: "200", bounce_key: "", smtp_host: "127.0.0.1", smtp_port: String(SMTP), smtp_tls: "none", smtp_auth: "none", smtp_user: "", smtp_password: "" }).flatMap(([k, v]) => ["-v", `${k}=${v}`]), "-f", "deploy/newsletter/setup.sql"])
const ask = (method: string, path: string, body?: object) => fetch(`${AT}/api${path}`, { method, headers: { authorization: `token shop:${KEY}`, "content-type": "application/json" }, body: body && JSON.stringify(body) })

const mails: string[] = []
const mailServer = net.createServer((c) => {
  let data = false, text = ""
  c.write("220 test\r\n"); c.on("error", () => {})
  c.on("data", (x) => {
    text += x
    if (data) { if (!text.includes("\r\n.\r\n")) return; mails.push(text); data = false; text = ""; return void c.write("250 ok\r\n") }
    for (const line of text.split("\r\n").slice(0, -1)) { data = /^DATA/i.test(line); c.write(data ? "354 go\r\n" : /^QUIT/i.test(line) ? "221 bye\r\n" : "250 ok\r\n") }
    text = ""
  })
})
const arrives = async (to: string) => {
  for (let i = 0; i < 100; i++) { const found = mails.findIndex((m) => m.includes(`To: ${to}`) || m.includes(`<${to}>`)); if (found >= 0) return mails.splice(found, 1)[0]!; await new Promise((r) => setTimeout(r, 100)) }
  throw new Error(`No email for ${to}`)
}
const plain = (mail: string) => mail.replace(/=\r\n/g, "").replace(/=([0-9A-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
async function signUp(email: string) {
  expect((await visitor()(`${page}/join`, { email })).to).toBe(`${site}${page}?sent=1`)
  const mail = plain(await arrives(email.toLowerCase())), pass = mail.match(/\?pass=([\w-]+)/)![1]!
  expect((await visitor()(`${page}/confirm`, { pass })).to).toBe(`${site}${page}?done=1`)
  return mail
}
const onLists = (email: string) => sql(`select string_agg(l.list_id || ' ' || l.status, ', ' order by l.list_id) from subscribers s join subscriber_lists l on l.subscriber_id = s.id where s.status = 'enabled' and s.email = '${email}'`)

let app: ChildProcess, shop: Awaited<ReturnType<typeof startShop>>
beforeAll(async () => {
  sql(`create database ${name}`, server.href)
  execFileSync(listmonk, ["--install", "--idempotent", "--yes", "--config", ""], { env, stdio: "ignore" })
  setUp(); setUp() // As at a second deployment.
  mailServer.listen(SMTP)
  app = spawn(listmonk, ["--config", ""], { env, stdio: "ignore" })
  for (let i = 0; i < 100; i++) { try { if ((await fetch(`${AT}/health`)).ok) break } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 100)) }
  shop = await startShop(undefined, { url: AT, key: KEY, list: 1000 })
})
afterAll(async () => { shop?.stop(); mailServer.close(); if (app) { const gone = new Promise((r) => app.once("exit", r)); app.kill(); await gone } sql(`drop database if exists ${name}`, server.href) })

it("starts with the shops' lists, and without samples", () => expect(sql("select string_agg(id || ' ' || name || ' ' || type, ', ' order by id) from lists; select count(*) from subscribers")).toBe("1000 North private, 1001 Other private\n0"))

it("sends the email that asks to confirm, and adds the person after it", async () => {
  const mail = await signUp("ama.serwaa+news@example.test")
  expect(mail).toMatch(/From: "?North Tools"? <news@north\.test>/); expect(mail).toContain("Subject: Please confirm: news and offers from North Tools"); expect(mail).toContain("Confirm my address"); expect(mail).not.toContain("9180")
  expect(onLists("ama.serwaa+news@example.test")).toBe("1000 confirmed")
  expect(JSON.parse(sql("select attribs from subscribers where email like 'ama%'"))).toMatchObject({ north: { language: "en", country: "gh" } })
})
it("adds somebody whom another shop knows, and leaves the other list alone", async () => {
  expect((await ask("POST", "/subscribers", { email: "kofi@example.test", name: "", status: "enabled", lists: [1001], attribs: { other: { language: "fr" } }, preconfirm_subscriptions: true })).status).toBe(200)
  await signUp("Kofi@example.test")
  expect(onLists("kofi@example.test")).toBe("1000 confirmed, 1001 confirmed")
  expect(JSON.parse(sql("select attribs from subscribers where email = 'kofi@example.test'"))).toMatchObject({ north: {}, other: { language: "fr" } })
})
it("brings back somebody who stopped everything, to this shop only", async () => {
  const id = Number(sql("select id from subscribers where email = 'kofi@example.test'"))
  expect((await ask("PUT", `/subscribers/${id}/blocklist`)).status).toBe(200); expect(onLists("kofi@example.test")).toBe("")
  await signUp("kofi@example.test")
  expect(onLists("kofi@example.test")).toBe("1000 confirmed, 1001 unsubscribed")
})
it("lets the shops' key do no more than that, and strangers nothing", async () => {
  for (const path of ["/settings", "/campaigns", "/users"]) expect((await ask("GET", path)).status, path).toBe(403)
  expect((await ask("POST", "/campaigns", {})).status).toBe(403)
  expect((await fetch(`${AT}/api/subscribers`)).status).toBe(403)
  expect((await fetch(`${AT}/api/public/subscription`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: "x@example.test", list_uuids: [sql("select uuid from lists where id = 1000")] }) })).status).toBe(400)
})
