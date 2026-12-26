import { expect, it, vi } from "vitest"
import { askerOf, hasRoom } from "@/lib/pressure"
import worker from "../../edge/worker.mjs"

const ask = (path: string, query = "", cookies: string[] = []) => askerOf("north", `/s/north${path}`, new URLSearchParams(query), cookies)

it("never turns away a basket, a checkout, an order, an account, a file or a machine", () => {
  for (const path of ["/gh/en/basket", "/gh/en/basket/count", "/gh/en/basket/panel", "/gh/en/checkout", "/gh/en/checkout/pay", "/gh/en/order/abc", "/gh/en/order", "/gh/en/waiting", "/gh/en/account", "/gh/en/account/orders", "/gh/en/viewing", "/payment/return", "/checking", "/order-placed", "/robots", "/sitemap", "/sitemaps/gh-en-1.xml", "/worker", "/offline", "/install", "/media/1/2/3/4", "/icons/a.png", "/account/back", "/indexnow"]) expect(ask(path), path).toBeNull()
})
it("knows a person by any cookie of this shop, and not by another shop's", () => {
  for (const path of ["/gh/en", "/gh/en/products", "/gh/en/products/paint", "/gh/en/categories/tools", "/gh/en/search", "/choose", "/gh/en/basket/shared"]) expect(ask(path), path).toBe("somebody")
  expect(ask("/gh/en", "", ["sf_north_cart_gh"])).toBe("person"); expect(ask("/gh/en", "", ["__Secure-sf_north_x"])).toBe("person"); expect(ask("/gh/en", "", ["sf_south_cart_gh", "_ga"])).toBe("somebody")
})
it("lets go first of links that only programs open in numbers", () => {
  for (const query of ["sort=name", "s.colour=red", "min=5", "add-to-cart=12", "share=whatsapp", "orderby=price"]) expect(ask("/gh/en/products", query), query).toBe("robot-like")
  for (const query of ["page=2", "v=variant_1", "utm_source=x", "gclid=1"]) expect(ask("/gh/en/products", query), query).toBe("somebody")
  expect(ask("/gh/en/search/suggest", "q=pa")).toBe("somebody"); expect(ask("/gh/en/products", "sort=name", ["sf_north_cart_gh"])).toBe("person")
})
it("turns nobody away while there is time, but never lets waiting pages fill the memory", () => {
  expect(hasRoom("robot-like", 20, .5)).toBe(true); expect(hasRoom("somebody", 60, .89)).toBe(true); expect(hasRoom("somebody", 61, 0)).toBe(false); expect(hasRoom("person", 151, 0)).toBe(false)
  expect([hasRoom("robot-like", 5, 1), hasRoom("somebody", 5, 1), hasRoom("somebody", 9, 1), hasRoom("person", 9, 1), hasRoom("person", 25, 1)]).toEqual([false, true, false, true, false])
})
it("is passed on by the Worker in front as it is, so that a flood isn't asked three times", async () => {
  const asked = vi.fn(async () => new Response("wait", { status: 503, headers: { "x-shop-closed": "busy" } })); vi.stubGlobal("fetch", asked)
  const answer = await worker.fetch(new Request("https://example.com/shop/gh/en"), { SHOP_PATH: "/shop", SHOP_HOST: "shop.example.com", EDGE_KEY: "k" }); vi.unstubAllGlobals()
  expect(answer.status).toBe(503); expect(await answer.text()).toBe("wait"); expect(asked).toHaveBeenCalledTimes(1)
})
