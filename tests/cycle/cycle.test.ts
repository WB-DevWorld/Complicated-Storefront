// One new product, from a customer's wish to the parcel and back, through every system's real code. Only Paystack is pretend.
// Start the practice system first: tests/cycle/run.sh. What it proves and what not: docs/quality/WHOLE-CYCLE.md.
import { execFile, spawnSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { afterAll, beforeAll, expect, it } from "vitest"
import { mailbox } from "../web/mail.mjs"
import { FRONT, startShop, visitor } from "../web/start"

const keys = JSON.parse(readFileSync(process.env.CYCLE_KEYS ?? "/tmp/journeys/journeys.json", "utf8")) as { cetech: string; gateway: string }
const page = "/shop/gh/en", email = `cycle${Date.now()}@example.test`
const url = "http://localhost:9000"
const FROM = "orders@shop.test", mail = mailbox(9479, FROM, "test-only")
/** Medusa signs its messages with it (run.sh). */
const NOTICE = "test-only-order-notice-secret-00000001"
/** The emails this walk's customer got with these words in them, as people read them. */
const emails = (words: string) => mail.state.mails.filter((m) => m.to.includes(email)).map((m) => m.raw.replace(/=\r\n/g, "").replace(/(?:=[0-9A-F]{2})+/g, (x) => Buffer.from(x.replace(/=/g, ""), "hex").toString())).filter((read) => read.includes(words))
/** Medusa's own message leads to exactly one. */
const oneEmail = async (words: string) => { await expect.poll(() => emails(words).length, { timeout: 40_000, message: `an email with "${words}"` }).toBe(1); return emails(words)[0]! }
let token = "", shop: Awaited<ReturnType<typeof startShop>>, known: Record<string, string | number> = {}

/** One part of books.py in the practice bench. Its own lines are printed, and a line that is wrong fails the test. */
async function books(part: string, given: object = {}) {
  // Not the kind that waits: the website in front of the shop runs in this process.
  const args = ["exec", "-w", "/home/frappe/frappe-bench/sites", "journeys-bench", "../env/bin/python", "-W", "ignore", "/tmp/books.py", "journeys.localhost", part, JSON.stringify(given)]
  const run = await new Promise<{ failed: boolean; stdout: string; stderr: string }>((done) => execFile("docker", args, (failed, stdout, stderr) => done({ failed: !!failed, stdout, stderr })))
  const [lines = "", state] = run.stdout.split("STATE ")
  console.log(lines + (run.failed ? run.stderr.slice(-1500) : ""))
  expect(lines.split("\n").filter((line) => line.includes("FAIL")), part).toEqual([]); expect(run.failed, part).toBe(false)
  known = JSON.parse(state!)
}
const pretend = (body?: object) => fetch(`http://${keys.gateway}:9933`, body && { method: "POST", body: JSON.stringify(body) }).then((r) => r.json())
const field = (html: string, name: string) => html.match(new RegExp(`name="${name}"[^>]*value="([^"]+)"`))?.[1] ?? ""
const plain = (html: string) => html.replaceAll("<!-- -->", "")
/** The words are in the page. Not `toContain`, which would print the whole page. */
const says = (html: string, ...words: string[]) => { for (const word of words) expect(plain(html).includes(word), word).toBe(true) }
const go = visitor()

beforeAll(async () => {
  expect(spawnSync("docker", ["cp", "-q", "tests/cycle/books.py", "journeys-bench:/tmp/books.py"]).status, "the practice system is not running").toBe(0)
  spawnSync("docker", ["exec", "journeys-bench", "rm", "-f", "/tmp/cycle.json"])
  token = (await (await fetch(`${url}/auth/user/emailpass`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: "ci@example.test", password: "ci-only-password-0001" }) })).json()).token
  const { sales_channels: [channel] } = await (await fetch(`${url}/admin/sales-channels?name=${encodeURIComponent("CETECH Next.js shop")}`, { headers: { authorization: `Bearer ${token}` } })).json()
  const [north] = JSON.parse(readFileSync("config/test.json", "utf8"))
  shop = await startShop({ real: { url, key: keys.cetech }, record: { payments: north.payments.map((p: object) => ({ ...p, hosts: ["checkout.paystack.com"] })), medusa: { ...north.medusa, salesChannelId: channel.id }, media: { ...north.media, fieldPrefix: "cetech", salesChannelId: channel.id }, delivery: { riderRegions: ["Greater Accra"], mixedBy: "cb" }, quoteRequests: true, orderEmails: { host: "localhost", port: 9479, from: FROM, passwordEnv: "MAIL_PASSWORD", noticeKeyEnv: "NOTICE_KEY", news: true } }, support: "help@north.test", env: { MAIL_PASSWORD: "test-only", NOTICE_KEY: NOTICE, NODE_EXTRA_CA_CERTS: mail.ca, CATALOGUE_SECONDS: "1" } })
}, 60_000)
afterAll(async () => { await shop?.stop(); mail.server.close() })

it("is asked for, bought, received and priced", async () => { for (const part of ["wanted", "bought", "received"]) await books(part) }, 120_000)

it("is written, checked by others and sent to the shop", () => books("prepared"), 60_000)

it("is found by a shopper, with its price for one and for more", async () => {
  // The number under the bars on the box. The Bridge sends ERPNext's once "send product facts" is ticked, which this walk leaves off.
  const headers = { authorization: `Bearer ${token}`, "content-type": "application/json" }, bars = String(Date.now())
  const { products: [made] } = await (await fetch(`${url}/admin/products?handle=${known.handle}&fields=id,variants.id,variants.metadata`, { headers })).json()
  expect((await fetch(`${url}/admin/products/${made.id}/variants/${made.variants[0].id}`, { method: "POST", headers, body: JSON.stringify({ barcode: bars }) })).status).toBe(200)
  for (const typed of [String(known.title), String(known.code), bars]) says((await go(`${page}/search?q=${encodeURIComponent(typed)}`)).body, `/products/${known.handle}`)
  says((await go(`${page}/products/${known.handle}`)).body, "GH₵17.16", "GH₵16.30", "GH₵15.44", "Soft bristles.", "In stock")
  // Where wholesale begins: the last price in ERPNext ends at 30.
  const { body } = await go(`${page}/products/${known.handle}`), ask = body.match(/href="([^"]*\/quote\?[^"]*)"[^>]*>or ask for a wholesale price/)?.[1]?.replaceAll("&amp;", "&")
  says(body, "13 – 30", "31 or more"); says((await go(ask!)).body, String(known.title), 'value="31"')
})

// The shop sells nothing in Togo, so its page there has the title and says where the shop does sell: no price, no description.
it("is shown in French in Togo, and in its first words in Ghana", async () => {
  await books("second_market")
  says((await go(`/shop/tg/fr/products/${known.handle}`)).body, String(known.french), "Ghana")
  const ghana = (await go(`${page}/products/${known.handle}`)).body
  says(ghana, String(known.title)); expect(plain(ghana).includes(String(known.french))).toBe(false)
}, 60_000)

/** A guest buys some of it, and as many of each other product, has it sent or comes for it, and pays. Paystack says so three times. */
async function buys(quantity: number, also: string[] = [], first = String(known.handle), version?: string, way = /Next working day|Next-day/) {
  const go = visitor(), orders = async () => ((await pretend()).messages as { body: string }[]).map((m) => JSON.parse(m.body).order).filter((o) => o?.id) as { id: string }[]
  const before = new Set((await orders()).map((o) => o.id))
  for (const handle of [first, ...also])
    await go(`${page}/basket/add`, { variant: version ?? field((await go(`${page}/products/${handle}`)).body, "variant"), handle, quantity: String(quantity) })
  await go(`${page}/checkout/save-address`, { email, first_name: "Ama", last_name: "Test", phone: "+233 20 000 0000", address_1: "1 Test Street", address_2: "", city: "Accra", province: "Greater Accra", postal_code: "" })
  const options = (await go(`${page}/checkout/delivery`)).body.split('name="option"').slice(1)
  await go(`${page}/checkout/save-delivery`, { option: options.find((part) => way.test(part))?.match(/value="([^"]+)"/)?.[1] ?? "" })
  const total = field((await go(`${page}/checkout/pay`)).body, "total")
  const { to } = await go(`${page}/checkout/start`, { provider: "pp_matlao-paystack_paystack", total })
  expect(to).toContain("https://checkout.paystack.com/")
  const reference = to!.split("/").pop()!
  expect((await go(`/shop/payment/return?reference=${reference}`)).to).toContain("/waiting")
  await pretend({ reference, times: 3 })
  expect((await go(`/shop/payment/return?reference=${reference}`)).to).toContain("/order")
  // Medusa's message about the new order may come a moment after the page.
  let order: { id: string } | undefined
  await expect.poll(async () => (order = (await orders()).find((o) => !before.has(o.id))), { timeout: 15_000 }).toBeTruthy()
  const link = (await go(`${page}/order`)).body.match(/href="([^"]+\/order\/[\w-]+)"/)![1]!
  says((await visitor()(link)).body, "Paid")
  return { shop_order: order!.id, paid: Number(total), link }
}

it("is bought by a guest, paid, and the order reaches the books", async () => books("sold", await buys(6)), 90_000)

it("is given up by another guest after paying, and nobody sends it", async () => {
  const { shop_order: given_up, link } = await buys(1)
  await books("given_up", { given_up })
  // The state, the money, and still what had been ordered.
  says((await visitor()(link)).body, "Cancelled", "Refunded", "GH₵67.16")
  says(await oneEmail("Your order is cancelled"), "Paid back for this order so far: GH₵67.16.")
}, 90_000)

it("is sent and delivered, and the shopper sees it", async () => {
  await books("handed_over")
  says((await visitor()(String(known.link))).body, "Delivered")
  await oneEmail("Your order is on its way")
}, 90_000)

it("comes back in part, the shelf fills up again, and the customer hears of the money", async () => {
  await books("comes_back")
  says(await oneEmail("We have paid money back to you"), "Paid back for this order so far: GH₵")
}, 90_000)

it("is bought together with another company's goods", async () => {
  await books("two_sellers")
  says((await go(`${page}/products/${known.handle}`)).body, "Consolidated Businesses")
  says((await go(`${page}/products/${known.cement}`)).body, "CETECH Ghana")
  const { shop_order: shared, paid: shared_paid } = await buys(2, [String(known.cement)])
  await books("shared_order", { shared, shared_paid })
}, 120_000)

it("is kept ready for a guest who comes for it", async () => {
  const { shop_order: collected, link } = await buys(1, [], undefined, undefined, /Pick up/), seen = async () => plain((await visitor()(link)).body)
  await books("ready", { collected })
  const page = await seen(), until = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(String(known.collect_by))).replace(",", "")
  says(page, "Ready to collect", `We keep it for you until ${until}.`)
  // Medusa tells the shop by itself when the Bridge has made the fulfilment.
  const words = await oneEmail("Your order is ready to collect")
  says(words, `We keep it for you until ${until}.`, `1 × ${known.title}`, "Pick up at the")
  await books("collected")
  const after = await seen(); says(after, "Collected"); expect(after.includes("We keep it for you")).toBe(false); expect(emails("Your order is ready to collect")).toHaveLength(1)
}, 120_000)

it("is only collected, or asked about first, when the seller wishes so", async () => {
  const at = `${page}/products/${known.handle}`, seen = async () => plain((await go(at)).body), soon = { timeout: 15_000 }
  // Another shop on the same Medusa doesn't deliver it; ours does.
  await books("wished", { wish: "Not delivered from this shop", code_wished: "not_delivered", shop: "Matlao app" })
  await new Promise((done) => setTimeout(done, 3000)); const ours = await seen(); says(ours, 'id="buy"'); expect(ours.includes("not delivered")).toBe(false)
  await books("wished", { wish: "Pick-up only", code_wished: "pick_up_only", shop: null })
  await expect.poll(seen, soon).toContain("This product is not delivered. You collect it at the store.")
  const guest = visitor(); await guest(`${page}/basket/add`, { variant: field((await guest(at)).body, "variant"), handle: String(known.handle), quantity: "1" })
  await guest(`${page}/checkout/save-address`, { email, first_name: "Ama", last_name: "Test", phone: "+233 20 000 0000", address_1: "1 Test Street", address_2: "", city: "Accra", province: "Greater Accra", postal_code: "" })
  const { body } = await guest(`${page}/checkout/delivery`), option = body.match(/name="option"[^>]*value="([^"]+)"|value="([^"]+)"[^>]*name="option"/)
  says(body, "so you collect this order at the store", "Pick up"); expect(body.split('name="option"')).toHaveLength(2)
  expect((await guest(`${page}/checkout/save-delivery`, { option: option?.[1] ?? option?.[2] ?? "" })).to).toContain("/checkout/pay")
  await books("wished", { wish: "Ask the customer service first", code_wished: "ask_first", shop: "CETECH web store" })
  await expect.poll(seen, soon).toContain("Please ask us before you order"); expect((await go(at)).body.includes('id="buy"')).toBe(false)
  await books("wished", { wish: null, code_wished: null, shop: null })
  await expect.poll(seen, soon).toContain('id="buy"'); expect((await seen()).includes("not delivered")).toBe(false)
}, 120_000)

it("comes in two colours, and only the one on the shelf can be bought", async () => {
  await books("versions")
  const at = `${page}/products/${known.glove}`, blue = (await go(`${at}?v=${known.blue}`)).body, red = (await go(`${at}?v=${known.red}`)).body
  says(blue, "Red", "Blue", "GH₵36.00", "In stock"); expect(field(blue, "variant")).toBe(known.blue); expect(blue.includes('id="buy"')).toBe(true)
  says(red, "GH₵30.00", "Out of stock"); expect(red.includes('id="buy"')).toBe(false)
  const { shop_order: glove_order, paid: glove_paid } = await buys(2, [], String(known.glove), String(known.blue))
  await books("version_sold", { glove_order, glove_paid })
}, 120_000)
