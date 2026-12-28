import { execFileSync } from "node:child_process"
import { mkdtempSync, readFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { expect, test } from "vitest"
import { opened } from "../../deploy/opening.mjs"
import { back, byAge, payments, publish } from "../../deploy/release.mjs"
import { dashboards, render, renderDashboard } from "../../deploy/render.mjs"
import { parseStorefronts } from "@/lib/config"
import { designNames } from "@/settings/brand"

const c = (n: number) => String(n).repeat(40), image = (n: number) => `ghcr.io/x/shop@sha256:${String(n).repeat(64)}`
type Copies = Record<string, { commit: string; image: string; order: number }>
const commits = (copies: Copies) => byAge(copies).map(([, copy]: [string, { commit: string }]) => copy.commit)

test("a release replaces the copy that is not serving, and going back the one that is", () => {
  const one: Copies = publish({}, c(1), image(1)), two: Copies = publish(one, c(2), image(2)), three: Copies = publish(two, c(3), image(3))
  expect(two.a).toEqual(one.a); expect(commits(two)).toEqual([c(2), c(1)])
  expect(three.b).toEqual(two.b); expect(commits(three)).toEqual([c(3), c(2)])
  const undone: Copies = back(three)
  expect(undone.b).toEqual(three.b); expect(commits(undone)).toEqual([c(2), c(2)])
  expect(() => back(one)).toThrow(/no release before/)
  expect(() => publish({}, "main", image(1))).toThrow(/full commit/)
})

test("closing payment closes both copies, and only opening it again undoes that", () => {
  const two: Copies = publish(publish({}, c(1), image(1)), c(2), image(2)), shut: Copies = payments(two, true)
  expect(render("production", two)).toContain("PAYMENTS_CLOSED: ${PAYMENTS_CLOSED:-}")
  for (const copies of [shut, publish(shut, c(3), image(3)), back(shut), back(publish(shut, c(3), image(3)))]) expect(render("production", copies)).toContain('PAYMENTS_CLOSED: "yes"')
  expect(payments(shut, false)).toEqual(two); expect(commits(shut)).toEqual(commits(two))
})

test("the compose file asks for every key a shop record names, and holds none", () => {
  const text = render("production", publish({}, c(1), image(1)))
  expect(text).toContain("CETECH_EDGE_KEY: ${CETECH_EDGE_KEY:?"); expect(text).toContain('rule: "Host(`intl.cetechbpa.com`)"'); expect(text).toContain(image(1)); expect(text).not.toMatch(/@[A-Z]+@/)
  expect(render("staging", publish({}, c(1), image(1)))).not.toContain("intl.cetechbpa.com`) ||")
  expect(() => render("staging", { a: { image: "x\n  privileged: true", order: 1 } })).toThrow(/not a copy/)
})

test("production's compose file stays as it was until production joins the parts for many brands", async () => {
  const copies = publish(publish({}, c(1), image(1)), c(2), image(2))
  const shops = [{ hosts: ["shop.example"], edgeKeyEnv: "EDGE_KEY", medusa: { urlEnv: "MEDUSA_URL", publishableKeyEnv: "SHOP_KEY" }, orderEmails: { passwordEnv: "ORDER_MAIL" } }]
  await expect(render("production", copies, shops)).toMatchFileSnapshot("production-compose.yml")
  expect(render("production", copies)).not.toMatch(/SETTINGS_|VAULT_KEY|PLATFORM_EDGE_KEY|SHOP_COPIES/)
  for (const part of ["VAULT_KEY: ${VAULT_KEY:-}", "settings:/home/node", "${PLATFORM_EDGE_KEY:+traefik", "scale: ${SHOP_COPIES:-1}"]) expect(render("staging", copies)).toContain(part)
})

test("staging is production's shop at another address, and search engines may list none of it", () => {
  const [live] = JSON.parse(readFileSync("config/cetech.json", "utf8")), [staging] = JSON.parse(readFileSync("config/cetech-staging.json", "utf8"))
  parseStorefronts([staging])
  expect(staging.seo.indexedCountries).toEqual([])
  // These may differ: the address, Medusa's channel number, the line that says it is a test, how it deals with customers of other shops, and what is tried on staging before it is opened to customers.
  const same = ({ publicOrigin, hosts, edgeKeyEnv, seo, signIn, access, checkoutCountries, payments, medusa, media, content, brand, visitors, signals, delivery, ...rest }: Record<string, unknown>) => ({ ...rest, media: { ...(media as object), salesChannelId: null } })
  expect(same(staging)).toEqual(same(live))
  // The store's address and hours stand on staging's contact page first, so here too. What production has must be the same.
  if (live.signals) expect(staging.signals).toEqual(live.signals)
  // The same look. Ways to reach the shop may stand on staging first; one that production has too must be the same.
  const { whatsapp, email, phone, tagline, ...look } = staging.brand
  expect({ ...look, ...Object.fromEntries(Object.entries({ whatsapp, email, phone, tagline }).filter(([k]) => k in live.brand)) }).toEqual(live.brand)
  // Everybody who can pay on staging is told that it is not a real shop.
  expect(staging.content.notice.text.en).toMatch(/test shop/); expect(live.content?.notice).toBeUndefined()
  // Ways to pay for delivery are tried on staging first. The rest of delivery is the same.
  expect(staging.delivery).toEqual({ ...live.delivery, ways: staging.delivery.ways }); for (const way of live.delivery.ways) expect(staging.delivery.ways).toContain(way)
  // What stands in the live menu, footer and front page was seen on staging, and no link leads to a page that isn't there.
  const parts = ({ menu = [], footer = [], home = [] }: Record<string, any[]>) => [...menu, ...footer, ...home.flatMap((p) => p.promises ?? p.banners ?? [p])]
  const seen = parts(staging.content), kinds = (shop: { content: { home: { kind: string }[] } }) => shop.content.home.map((p) => p.kind)
  expect(kinds(live)).toEqual(kinds(staging))
  for (const part of parts(live.content)) expect(seen.some((x) => JSON.stringify({ ...x, to: part.to }) === JSON.stringify({ ...part, to: part.to })), JSON.stringify(part)).toBe(true)
  for (const shop of [staging, live]) for (const [, name] of JSON.stringify(shop.content).matchAll(/"to":"\/pages\/([\w-]+)"/g)) expect(shop.content.pages.map((p: { name: string }) => p.name)).toContain(name)
  for (const shop of [staging, live]) expect(shop.media.salesChannelId).toBe(shop.medusa.salesChannelId)
  expect(staging.medusa.salesChannelId).not.toBe(live.medusa.salesChannelId)
  // Visits are counted only by a shop whose privacy page says so, and never staging's among the live ones.
  for (const shop of [staging, live]) if (shop.visitors) expect(shop.content.pages.find((p: { name: string }) => p.name === "privacy")?.body.en).toBeTruthy()
  if (live.visitors) expect(staging.visitors?.websiteId).not.toBe(live.visitors.websiteId)
})

test("staging's other shops only show another design each, and ask the server for nothing new", () => {
  const all = JSON.parse(readFileSync("config/cetech-staging.json", "utf8")), [first, ...others] = all
  expect(parseStorefronts(all)).toHaveLength(all.length)
  // The first one is what opens for customers: the release and its checks look at it.
  expect([first.publicPath, first.brand.design ?? "market"]).toEqual(["/intl", "market"])
  // Every design can be seen once.
  expect(others.map((s: { brand: { design: string } }) => s.brand.design).sort()).toEqual(designNames.filter((d) => d !== "market").sort())
  expect(new Set(all.map((s: { publicPath: string }) => s.publicPath)).size).toBe(all.length)
  expect(first.payments.map((p: { provider: string }) => p.provider)).toEqual(["pp_matlao-paystack_paystack"]); expect(first.medusa.customerKeyEnv).toBeTruthy(); expect(first.tryCheckout).toBeUndefined(); expect(first.signals.place?.hours).toHaveLength(2)
  const names = (shop: unknown) => new Set(JSON.stringify(shop).match(/"\w+Env":"\w+"/g))
  for (const shop of others) {
    expect([shop.publicOrigin, shop.hosts], shop.id).toEqual([first.publicOrigin, first.hosts])
    expect([shop.medusa.salesChannelId, shop.media], shop.id).toEqual([first.medusa.salesChannelId, first.media])
    expect(shop.search, shop.id).toEqual(first.search)
    expect(shop.seo.indexedCountries, shop.id).toEqual([]); expect(shop.content.notice.text.en, shop.id).toMatch(/test shop/)
    // A name the server doesn't know would stop the whole release, the first shop's too.
    expect([...names(shop)].filter((n) => !names(first).has(n)), shop.id).toEqual([])
    // Paystack sends people back to one address only, the first shop's. So nobody pays in the others.
    expect([shop.payments, shop.tryCheckout], shop.id).toEqual([[], true])
    expect(shop.visitors, shop.id).toBeUndefined()
    // AccessLobby knows two of them by a registration of their own, for one account in several shops. Another shop's would send people to that shop.
    const registered = ["cetech-atlas", "cetech-studio"].includes(shop.id)
    expect(shop.signIn, shop.id).toEqual(registered ? { ...first.signIn, clientId: `${shop.id}-staging` } : undefined)
    expect(shop.medusa.customerKeyEnv, shop.id).toBe(registered ? first.medusa.customerKeyEnv : undefined)
  }
})

test("the dashboard has a public address only when it is opened, and going back runs the image before", () => {
  const two: Copies = publish(publish({}, c(1), image(1)), c(2), image(2)), site = dashboards.staging
  const shut = renderDashboard("staging", two, { ...site, open: false }), open = renderDashboard("staging", two, { ...site, open: true })
  for (const text of [shut, open]) { expect(text).toContain(image(2)); expect(text).not.toContain(image(1)); expect(text).not.toMatch(/@[A-Z]+@|ports:/) }
  expect(shut).not.toContain("traefik"); expect(open).toContain(`traefik.http.routers.storefront-dashboard.rule=Host(\`${site.host}\`)`)
  // The drafts are served by the shops, under a router of their own.
  const shops = (yes: boolean) => render("staging", two, undefined, true, { ...site, open: yes })
  expect(shops(false)).not.toContain(site.preview + "`"); expect(shops(true).match(/-preview\.rule=/g)).toHaveLength(2)
  expect(shops(true)).toContain(`SETTINGS_URL: \${SETTINGS_URL:-${site.inside}}`); expect(shops(true)).toContain(`PREVIEW_ORIGIN: \${PREVIEW_ORIGIN:-https://${site.preview}}`)
  // The dashboard answers to a name no other team has, and finds only its own database.
  expect(open).toContain(`${new URL(site.inside).hostname}:\n`); expect(open).toContain("@storefront-dashboard-database:")
  // Its own network has a fixed range: the shared server has none left to hand out.
  expect(open).toContain(`subnet: \${DASHBOARD_SUBNET:-${site.subnet}}`); expect(site.subnet).toMatch(/^10\.\d+\.\d+\.\d+\/28$/)
  expect(render("dashboard-staging", back(two))).toContain(image(1))
  expect(() => render("dashboard-other", two)).toThrow(/staging or production/); expect(() => render("dashboard-production", two)).toThrow(/no dashboard/)
})

test("the newsletter's app, on the shared network too, asks for its database by a name no other team has", () => {
  const text = readFileSync("deploy/newsletter/compose.yml", "utf8")
  expect(text).toContain("LISTMONK_db__host: newsletter-database\n"); expect(text).toContain("networks: {default: {aliases: [newsletter-database]}}")
})

test("after a crash of Docker the containers come back by themselves", () => {
  const texts = [render("staging", publish({}, c(1), image(1))), render("production", publish({}, c(1), image(1))), render("dashboard-staging", publish({}, c(1), image(1))), readFileSync("deploy/newsletter/compose.yml", "utf8")]
  for (const text of texts) { expect(text).toContain("restart: always"); expect(text).not.toMatch(/^\s*restart: (?!always$|"no"$)/m) }
})

test("tells search engines the same return time as the shop's own page", () => {
  for (const file of ["cetech", "cetech-staging"]) {
    const [shop] = JSON.parse(readFileSync(`config/${file}.json`, "utf8")), page = shop.content.pages.find((p: { name: string }) => p.name === shop.seo.returns.page)
    expect(JSON.stringify(page.body.en), file).toContain(`within ${shop.seo.returns.days} days`)
  }
})

test("the live shop opens step by step, with what was tried on staging, and nothing opens early", () => {
  const [live] = JSON.parse(readFileSync("config/cetech.json", "utf8")), [staging] = JSON.parse(readFileSync("config/cetech-staging.json", "utf8"))
  // Whatever step the real record has reached, this starts before the first one.
  const { signIn: _, ...rest } = live, { customerKeyEnv: __, ...medusa } = live.medusa
  const pages = live.content.pages.filter((p: { name: string }) => p.name === "returns")
  const closed = { ...rest, medusa, checkoutCountries: [], payments: [], content: { footer: [], pages } }
  const upTo = (...names: string[]) => { const shop = opened(closed, staging, ...names); parseStorefronts([shop]); return shop }

  const front = upTo("front"), text = JSON.stringify(front)
  expect([front.payments, front.checkoutCountries, front.signIn]).toEqual([[], [], undefined])
  expect(text).not.toMatch(/Paystack|test shop|staging/i)
  // Every page a link names is there.
  const names = front.content.pages.map((p: { name: string }) => p.name)
  for (const [, page] of text.matchAll(/"\/pages\/([\w-]+)"/g)) expect(names).toContain(page)
  expect(upTo("front", "front")).toEqual(front)

  const paid = upTo("front", "payment")
  expect([paid.payments, paid.checkoutCountries]).toEqual([staging.payments, ["gh"]]); expect(paid.content.notice).toBeUndefined()
  expect(() => upTo("payment")).toThrow(/front first/); expect(() => upTo("account")).toThrow(/sign-in first/); expect(() => upTo("everything")).toThrow(/One of/)

  const all = upTo("front", "payment", "sign-in", "account")
  expect(all.signIn.clientId).toBe("cetech-shop"); expect(JSON.stringify(all)).not.toMatch(/staging/i)
  expect([all.publicOrigin, all.hosts, all.edgeKeyEnv, all.medusa.salesChannelId]).toEqual([live.publicOrigin, live.hosts, live.edgeKeyEnv, live.medusa.salesChannelId])
})

test("the first release of all makes the branch, and going back only ever moves it forward", () => {
  const dir = mkdtempSync(`${tmpdir()}/deploy-branch-`), git = (...a: string[]) => execFileSync("git", ["-C", dir, ...a], { encoding: "utf8" }).trim()
  git("init", "-q", "--bare")
  const env = { ...process.env, REMOTE: dir, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@example.test", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@example.test" }
  const run = (...a: string[]) => execFileSync("node", ["deploy/release.mjs", ...a], { env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim()
  expect(run("now", "production")).toBe("")
  expect(() => run("back", "production")).toThrow(/no release before/)
  expect(run("publish", "production", c(1), image(1))).toBe(c(1)); expect(run("now", "production")).toBe(c(1))
  run("publish", "production", c(2), image(2)); expect(run("back", "production")).toBe(c(1)); expect(run("now", "production")).toBe(c(1))
  run("close", "production"); expect(git("show", "deploy-production:compose.yml")).toContain('PAYMENTS_CLOSED: "yes"')
  run("open", "production"); expect(git("show", "deploy-production:compose.yml")).not.toContain('PAYMENTS_CLOSED: "yes"')
  expect(() => run("close", "dashboard-staging")).toThrow(/no shop here/)
  expect(run("copy", "dashboard-staging", c(1))).toBe(""); run("publish", "dashboard-staging", c(1), image(1))
  const mark = run("copy", "dashboard-staging", c(2)); expect(mark).toMatch(new RegExp(`^${c(2)}-\\d+$`)); expect(run("now", "dashboard-staging")).toBe(c(1))
  expect(git("show", "deploy-dashboard-staging:compose.yml")).toContain(`RELEASE: "${mark}"`); expect(() => run("copy", "production", c(2))).toThrow(/for the dashboard/)
  run("publish", "dashboard-staging", c(2), image(2)); expect(git("show", "deploy-dashboard-staging:compose.yml")).toContain(`RELEASE: "${mark}"`)
  expect(git("rev-list", "--count", "deploy-production")).toBe("5")
  expect(git("show", "deploy-production:compose.yml")).toContain(image(1)); expect(git("branch", "--list").split(/\s+/)).toEqual(["deploy-dashboard-staging", "deploy-production"])
})

test("every setting of the back end reaches it on the server, or is left out for a reason", () => {
  const LEFT_OUT = {
    // Real money. Staging must not be able to use a live key, whatever is typed there.
    RECEIVING_LIVE: "real accounts", LEDGER_LIVE: "real money",
    PAYSTACK_URL: "only for tests",
    // Doors for Medusa, which can't reach the back end: it is only on its own service's network.
    MEDUSA_NOTICE_KEY: "a door for Medusa", QUOTE_KEY: "a door for Medusa",
  }
  const names = [...readFileSync("backend/.env.example", "utf8").matchAll(/^(?:# )?([A-Z][A-Z0-9_]+)=/gm)].map(([, name]) => name!)
  const file: string = render("dashboard-staging", publish({}, c(1), image(1))), service = file.slice(file.indexOf("\n  storefront-backend:"), file.indexOf("\n  backend-database:"))
  const reach = new Set([...service.matchAll(/^ {6}([A-Z][A-Z0-9_]+):/gm)].map(([, name]) => name!))
  expect(names.length).toBeGreaterThan(30)
  expect(names.filter((name) => !reach.has(name)).sort()).toEqual(Object.keys(LEFT_OUT).sort())
})
