// Opens the live shop one step at a time, by changing its record. Each step waits for the owner's yes.
//   node deploy/opening.mjs front | payment | sign-in | account
// It writes config/cetech.json; review the difference and send it as a pull request. What was tried on
// staging is copied from staging's record, so customers get what was tested and nothing is typed again.
// docs/plan/OPENING-THE-CETECH-SHOP.md says what must be true before each step.
import { readFileSync, writeFileSync } from "node:fs"

const file = (name) => new URL(`../config/${name}.json`, import.meta.url)
const promises = (home, keep) => home.map((part) => (part.kind === "promises" ? { ...part, promises: part.promises.filter(keep) } : part))
/** Staging's privacy page speaks of a test shop, so it never comes along. Nor do links to it. */
const mine = (live) => (link) => link.to !== "/pages/privacy" || live.content.pages.some((p) => p.name === "privacy")

const steps = {
  /** Menu, home page, contact page and tagline. While nobody can pay, the home page doesn't speak of paying. */
  front(live, tried) {
    const { menu, footer, home, pages } = tried.content, have = new Set(live.content.pages.map((p) => p.name))
    const open = live.payments.length > 0
    return {
      ...live,
      brand: { ...live.brand, tagline: tried.brand.tagline },
      content: {
        ...live.content, menu: menu.filter(mine(live)), footer: footer.filter(mine(live)), home: promises(home, (p) => open || p.icon !== "payment"),
        pages: [...pages.filter((p) => p.name !== "privacy" && !have.has(p.name)), ...live.content.pages],
      },
    }
  },
  payment(live, tried) {
    if (!live.content.home) throw new Error("Do the step front first: customers who pay need the contact page.")
    return { ...live, checkoutCountries: tried.checkoutCountries, payments: tried.payments, content: { ...live.content, home: tried.content.home } }
  },
  // The shop's own registration at AccessLobby's production. None of this is secret.
  "sign-in": (live) => ({ ...live, signIn: { issuer: "https://accounts.accesslobby.com/realms/accesslobby-first-party", api: "https://api.accesslobby.com", website: "https://app.accesslobby.com", clientId: "cetech-shop" } }),
  /** Order history and saved addresses. From here on a release refuses to start without the key. */
  account(live, tried) {
    if (!live.signIn) throw new Error("Do the step sign-in first.")
    return { ...live, medusa: { ...live.medusa, customerKeyEnv: tried.medusa.customerKeyEnv } }
  },
}

export function opened(live, tried, ...names) {
  return names.reduce((shop, name) => {
    if (!Object.hasOwn(steps, name)) throw new Error(`One of: ${Object.keys(steps).join(", ")}`)
    return steps[name](shop, tried)
  }, live)
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const [live, ...others] = JSON.parse(readFileSync(file("cetech"), "utf8")), [tried] = JSON.parse(readFileSync(file("cetech-staging"), "utf8"))
  writeFileSync(file("cetech"), `${JSON.stringify([opened(live, tried, process.argv[2]), ...others], null, 2)}\n`)
}
