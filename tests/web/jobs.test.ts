// "Paint a room" in the built app: from the size of a room to a basket, without scripts.
import { afterAll, beforeAll, expect, it } from "vitest"
import { read } from "../../scripts/seo-audit"
import { categories, goods, jobs } from "./jobs.mjs"
import { site, startShop, visitor } from "./start"

const at = "/shop/gh/en/jobs/paint-a-room", room = "length=5&width=4&height=2.5&area=&doors=1&windows=2&coats=2"
let shop: Awaited<ReturnType<typeof startShop>>
beforeAll(async () => { shop = await startShop({ record: { jobs } }); shop.back.state.more = goods(); shop.back.state.categories = categories })
afterAll(() => shop?.stop())
/** The words of the page, as a person reads them. */
const words = async (path: string) => { const r = await visitor()(path); expect(r.status, path).toBe(200); return { text: read(r.body).text.replace(/\s+/g, " "), body: r.body.replace(/<!-- -->/g, "") } }
const fields = (body: string) => [...body.matchAll(/<input type="hidden" name="(q\.[^"]+)" value="(\d+)"/g)].map((m) => [m[1], m[2]])

it("asks for the size first, and says what the job takes", async () => {
  const { text, body } = await words(at)
  expect(text).toContain("How large is it?"); expect(text).toContain("Primer or undercoat"); expect(text).toContain("Dust sheet (if you need it)")
  expect(body).toMatch(/<form[^>]*action="\/shop\/gh\/en\/jobs\/paint-a-room#list"/); expect(fields(body)).toEqual([]); expect(text).not.toContain("Your list")
})

it("counts paint and packs, says what it assumed, and leaves out what can't be had", async () => {
  const { text, body } = await words(`${at}?${room}`)
  // 45 m² of wall, less a door and two windows, is 40.3. Two coats and a tenth more, at 10 m² a litre: 8.9 litres.
  expect(text).toContain("Walls: about 40 m²."); expect(text).toContain("About 9 litres for 40 m², 2 coats.")
  expect(text).toContain("The product doesn't say how far it goes, so we counted 10 m² for each litre and coat."); expect(text).toContain("1 × 1L + 2 × 4L"); expect(text).toContain("That is 9 litres in all.")
  expect(text).toContain("Washable silk emulsion"); expect(text).toContain("so we counted 8 m² for each litre and coat")
  expect(text).toContain("Out of stock at the moment. It is not in the total."); expect(text).toContain("This shop doesn't sell this at the moment. It is not in the total.")
  // Paint 140, primer for 5.5 litres 180, the small roller 15, two rolls of tape 24. No sheet: nobody asked for it.
  expect(text).toContain("Total for 4 products GH₵359.00"); expect(fields(body)).toEqual([["q.variant_10", "1"], ["q.variant_11", "2"], ["q.variant_14", "2"], ["q.variant_17", "1"], ["q.variant_18", "2"]])
})

it("changes the list by its links alone, and the total with it", async () => {
  const first = (await words(`${at}?${room}`)).body, link = (body: string, says: RegExp) => [...body.matchAll(/<a [^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g)].find((m) => says.test(m[2]!.replace(/<[^>]+>/g, "")))![1]!.replaceAll("&amp;", "&")
  const silk = await words(link(first, /^Washable silk/))
  expect(silk.text).toContain("12 m² for each litre and coat, from the product's own details."); expect(silk.text).toContain("GH₵439.00")
  const less = await words(link(silk.body, /^Take off the list: Primer/)); expect(less.text).toContain("Total for 3 products GH₵259.00"); expect(less.text).toContain("Not in your list. Not in the total.")
  const more = await words(link(less.body, /^Put on the list: Dust sheet/)); expect(more.text).toContain("Total for 4 products GH₵284.00")
  expect((await words(link(more.body, /^Put on the list: Primer/))).text).toContain("GH₵464.00")
  // Counting again keeps what was chosen.
  expect(more.body).toContain('type="hidden" name="use.paint" value="washable-silk-emulsion"'); expect(more.body).toContain('type="hidden" name="without" value="primer"')
  expect((await words(`${at}?${room}&use.paint=gone`)).text).toContain("so this is another")
})

it("puts the whole list in the basket with one form", async () => {
  const go = visitor(), { body } = await go(`${at}?${room}`), added = await go("/shop/gh/en/basket/add", fields(body) as string[][])
  expect([added.status, added.to]).toEqual([303, `${site}/shop/gh/en/basket`])
  const [cart] = [...shop.back.state.carts.values()].slice(-1)
  expect(cart.lines.map((l: { variant: string; quantity: number }) => [l.variant, l.quantity])).toEqual([["variant_10", 1], ["variant_11", 2], ["variant_14", 2], ["variant_17", 1], ["variant_18", 2]])
})

it("says which box is wrong, and counts nothing", async () => {
  const { text, body } = await words(`${at}?length=5&width=1,200&height=&doors=1`)
  expect(text).toContain("Please check the marked boxes."); expect(text).toContain("Write a number we can use, such as 4.5."); expect(text).toContain("We need this to count.")
  expect(body).toMatch(/<input id="width"[^>]*aria-invalid="true"[^>]*value="1,200"|<input id="width"[^>]*value="1,200"[^>]*aria-invalid="true"/); expect(text).not.toContain("Your list")
  for (const odd of ["length=%3Cscript%3E&width=1&height=1", "length=5&length=6&width=4&height=2", `area=40&use.paint=${"x".repeat(5000)}`, "area=40&without=nothing,primer,,&with=%00", "area=1000&coats=4"]) await words(`${at}?${odd}`)
  expect((await words(`${at}?length=%3Cscript%3E&width=1&height=1`)).body).not.toContain('value="<script>')
})

it("speaks French, and has pages only for the jobs in the shop's record", async () => {
  const { text } = await words(`/shop/tg/fr/jobs/paint-a-room?${room.replace("2.5", "2,5")}`)
  expect(text).toContain("Peindre une pièce"); expect(text).toContain("nous avons compté 10 m² par litre et par couche"); expect(text).toContain("Nous n’envoyons pas cela dans votre pays"); expect(text).toContain("Total pour 4 produits")
  // Nobody can pay from there, so there is no button that promises it.
  expect(text).toContain("Le paiement en ligne n’est pas encore ouvert"); expect(text).not.toContain("Tout ajouter au panier")
  expect((await visitor()("/shop/gh/en/jobs/none")).status).toBe(404); expect((await visitor()("/gh/fr/jobs/paint-a-room", undefined, { host: "south.localhost:3100", port: 3100 })).status).toBe(404)
  // A floor needs no height.
  expect((await words("/shop/gh/en/jobs/tile-a-floor?length=4&width=3")).text).toContain("Floor: about 12 m².")
})

it("is one page for search engines, and what comes out for one room is not", async () => {
  const page = read((await visitor()(at)).body), counted = read((await visitor()(`${at}?${room}`)).body)
  expect(page.robots ?? "").not.toMatch(/noindex/); expect(page.h1).toEqual(["Paint a room"]); expect(page.titles).toEqual(["Paint a room | North Tools Ghana"])
  expect([...page.versions.keys()]).toEqual(expect.arrayContaining(["en-GH", "fr-TG"])); expect(counted.robots).toMatch(/noindex/)
  expect([page.canonicals, counted.canonicals]).toEqual([[site + at], [site + at]])
  expect((await visitor()("/shop/sitemaps/gh-en-1.xml")).body).toContain("/gh/en/jobs/paint-a-room<"); expect((await visitor()("/shop/sitemaps/tg-fr-1.xml")).body).not.toContain("tile-a-floor")
})
