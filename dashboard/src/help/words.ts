/**
 * Help for people who run a store or sell in one (docs/architecture/HELP-PAGES.md). This file has the shape of a page and
 * finds the page for a screen. The words stand in store.ts and seller.ts. Nothing here may need the server: the link in the
 * browser uses it too.
 */
export type Who = "store" | "seller"
export type Help = {
  /** Its address: /help/<who>/<id>. Never changed afterwards. */
  id: string; title: string; /** One line for the list. */ say: string
  /** The screens it belongs to, as `screenOf` calls them. "?see=offers" behind one means only that part. Empty: other pages lead to it. */
  at: string[]
  /** The words of BACKEND_PARTS that its screens need. Without them the page stays away, as the screens do. */
  needs?: string[]
  /** Paragraphs, "## ", "- ", "1. ", **strong**, *example*, tables, and links such as [Orders](store/orders). What stands in “these” is read on the screen, word for word: the test looks. */
  text: string
  /** What nobody has settled. The reader sees `say`, and `ask` is what has to be answered by `waits`. */
  open?: { say: string; ask: string; waits: ("paystack" | "lawyer" | "owner")[] }[]
  /** Lines of code that a number or a rule in the text comes from. When one of them changes, the test asks to read the page again. */
  rests?: { file: string; has: string }[]
}

export const helpOn = () => named().includes("help")
const named = () => (process.env.BACKEND_PARTS ?? "").split(/\s+/)
export const stands = (h: Help) => (h.needs ?? []).every((x) => named().includes(x))

/** What a screen is called here, whatever store, seller or order it shows: "/business/sto_1/orders" is "/business/[store]/orders". */
export const screenOf = (path: string) => {
  const parts = path.replace(/\/+$/, "").split("/").map((x) => (/^sto_/.test(x) ? "[store]" : /^plc_/.test(x) ? "[place]" : /^biz_/.test(x) ? "[business]" : /^prt_/.test(x) ? "[part]" : /^app_/.test(x) ? "[app]" : x))
  // One text, one picture or one review is the same screen as their list.
  return (parts[1] === "admin" && parts[2] === "collections" ? parts.slice(0, 4) : parts).join("/")
}
/** The address of the help for a screen: of the part of it that shows now, or else of the whole. */
export function helpFor(pages: { to: string; at: string[] }[], path: string, query: string) {
  const screen = screenOf(path), now = new URLSearchParams(query), fits = (at: string) => { const [where, part] = at.split("?"); return where === screen && (!part || [...new URLSearchParams(part)].every(([k, v]) => now.get(k) === v)) }
  const all = pages.flatMap((p) => p.at.filter(fits).map((at) => ({ to: p.to, at })))
  return (all.find((x) => x.at.includes("?")) ?? all[0])?.to
}

/** Screens without a page of help, and why. The test wants each screen to have one or the other. */
export const WITHOUT: Record<string, string> = {
  "/admin/plans": "Only the platform's owner", "/admin/privacy": "Only the platform's owner", "/admin/access": "It only shows what the reader may do", "/admin/collections/history": "The platform's owner. A store's own history is a part of People and shops",
  "/admin/collections/shop-access": "The platform's own shops", "/admin/collections/shop-accounts": "Only the platform's owner", "/admin/collections/brands": "The platform's owner", "/admin/collections/staff": "Only the platform's owner", "/admin/collections/keys": "Only the platform's owner",
  "/business": "A list. The link leads to all pages", "/business/compared": "Only the platform's staff", "/business/invitation": "One button, and it says what happens",
  // For the pages of sellers, which another change brings.
  "/business/[id]/account": "For sellers: to be written", "/business/[id]/disputes": "For sellers: to be written",
  "/selling": "For sellers: to be written", "/selling/invitation": "For sellers: to be written", "/selling/[id]": "For sellers: to be written",
}
