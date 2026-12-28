/**
 * What a person may do in one shop, and the roles that give it. No server code here, because pages in
 * the browser use the words too. The rules themselves are asked in access.ts, on the server.
 * A name is `area.action`. Nothing asks for a role by name, except for the owner, whose role is fixed.
 */
export const PERMISSIONS = {
  "shop.edit": ["The shop", "Change the shop's look, words and trust marks, as a draft"],
  "shop.publish": ["The shop", "Make the shop's look and words public"],
  "shop.close": ["The shop", "Close the shop for now, and open it again"],
  "content.edit": ["Pages and articles", "Write pages and articles, as drafts"],
  "content.publish": ["Pages and articles", "Make pages and articles public, take them back and delete them"],
  "menus.edit": ["Menus", "Change the shop's menus, as a draft"],
  "menus.publish": ["Menus", "Make menus public"],
  "search.edit": ["Search engines and marketing", "Change what search engines are told about the shop, as a draft"],
  "search.publish": ["Search engines and marketing", "Make what search engines are told public"],
  "reviews.decide": ["Search engines and marketing", "Show or hide customers' reviews"],
  "support.answer": ["Customers' questions", "Read what customers write, with their names and contacts, and answer them"],
  "referrals.manage": ["Search engines and marketing", "Make and stop the referral codes of partners, and see how many orders each brought"],
  "referrals.approve": ["Search engines and marketing", "Approve what referral partners earned, and hand it on to ERPNext to be paid"],
  "wants.manage": ["Products and stock", "See what customers ask for that the shop doesn't have, without their names, and say how far buying it is"],
  "offers.decide": ["Products and stock", "Look at what other businesses want to sell in this shop, and let it be shown or send it back"],
  "products.see": ["Products and stock", "See products, prices and stock"],
  "orders.see": ["Orders", "See orders, with the name, phone and address to send them to"],
  "orders.download": ["Orders", "Download orders as a file"],
  "customers.see": ["Customers", "See the list of customers and their emails"],
  "sellers.manage": ["Sellers", "Invite, check, suspend and close the sellers in this store, and decide what new ones are offered"],
  "sellers.judge": ["Sellers", "Read and judge disputes between customers and sellers, and read what buyers write about sellers before others do"],
  "money.see": ["Money", "See the amounts of orders: ordered for, received and paid back"],
  "reports.see": ["Reports", "See the numbers from visits to orders"],
  "domains.manage": ["Settings", "Add, choose and remove the shop's domains"],
  "access.manage": ["Settings", "Decide about customers of other shops: whether they find this shop, sign in and order"],
  "staff.manage": ["People", "Invite people, choose their roles, switch them off and remove them"],
  "roles.manage": ["People", "Make and change roles"],
  "history.see": ["People", "Read who did what"],
  "data.download": ["Settings", "Download the shop's own data"],
} as const satisfies Record<string, readonly [area: string, say: string]>
export type Permission = keyof typeof PERMISSIONS
/** The areas, each with its permissions, in the order of the list. `without`: what means nothing in this shop. */
export const areas = (without: readonly Permission[] = []) => [...Map.groupBy(ALL.filter((p) => !without.includes(p)), (p) => PERMISSIONS[p][0])]
/** They mean something only in a store where other businesses sell too. Anywhere else nobody reads a word about them. */
export const OF_SELLERS = ["sellers.manage", "sellers.judge"] as const satisfies Permission[]
/** Something a shop has drafts of. Each has `<area>.edit` and `<area>.publish`. */
export type Area = "shop" | "content" | "menus" | "search"
/** What each is called in the middle of a sentence. */
export const AREAS: Record<Area, string> = { shop: "the shop's look and words", content: "pages or articles", menus: "menus", search: "what search engines are told" }
/** Whoever has one of these works on what customers read, and needs the shop's settings and pictures for it. */
export const EDITS = ["shop.edit", "content.edit", "menus.edit", "search.edit"] as const satisfies Permission[]
export const PUBLISHES = ["shop.publish", "content.publish", "menus.publish", "search.publish"] as const satisfies Permission[]
/** Whoever has one of these can look at the shop's settings, which they need for their part. */
export const READS = [...EDITS, "domains.manage", "access.manage", "referrals.manage"] as const satisfies Permission[]
// Add a permission only together with what asks for it: a box that does nothing misleads whoever ticks it.
export const ALL = Object.keys(PERMISSIONS) as Permission[]
export const isPermission = (x: unknown): x is Permission => typeof x === "string" && Object.hasOwn(PERMISSIONS, x)

/** What each permission brings along. Who may publish may also save a draft; who may download orders may see them. */
const BRINGS: Partial<Record<Permission, Permission[]>> = {
  "shop.publish": ["shop.edit"], "content.publish": ["content.edit"], "menus.publish": ["menus.edit"], "search.publish": ["search.edit"],
  // Amounts stand beside orders.
  "money.see": ["orders.see"],
  // Nobody approves an amount they can't see.
  "referrals.approve": ["money.see"],
  // The file has every name and every amount.
  "orders.download": ["orders.see", "customers.see", "money.see"],
  "roles.manage": ["staff.manage"],
  // The file has the history and the numbers too.
  "data.download": ["history.see", "reports.see"],
}
/** The list with everything it brings along, each once, in the order of the list above. Unknown names fall away. */
export function whole(list: readonly unknown[]): Permission[] {
  const all = new Set<Permission>(), add = (p: Permission) => { if (all.has(p)) return; all.add(p); BRINGS[p]?.forEach(add) }
  list.filter(isPermission).forEach(add)
  return ALL.filter((p) => all.has(p))
}

/**
 * The roles every shop has from the start. Their numbers are kept in the database, so a name here never
 * changes its meaning. A shop makes its own version of one, or a new one, under People and shops.
 */
export const READY = {
  owner: { name: "Store owner", say: "Everything in this shop. Only an owner makes another owner, and this role can't be changed.", may: ALL },
  administrator: { name: "Store administrator", say: "Everything, except over the owners.", may: ALL },
  manager: { name: "Store manager", say: "Runs the shop day by day: look, content, menus, orders, customers' questions and numbers. Not people, domains or roles.", may: whole([...PUBLISHES, "reviews.decide", "support.answer", "wants.manage", "offers.decide", "referrals.manage", "shop.close", "products.see", "orders.download", "reports.see", "history.see"]) },
  products: { name: "Product manager", say: "Sees products and stock and what customers ask for, writes about products, looks after reviews and checks what other businesses want to sell. The shop's own products are changed in the PIM and ERPNext.", may: whole(["wants.manage", "offers.decide", "products.see", "content.edit", "reviews.decide", "reports.see"]) },
  orders: { name: "Order manager", say: "Sees orders, customers, products and amounts, and answers customers.", may: whole(["support.answer", "wants.manage", "orders.see", "customers.see", "products.see", "money.see"]) },
  content: { name: "Content editor", say: "Writes pages and articles as drafts. Somebody else makes them public.", may: whole(["content.edit"]) },
  marketing: { name: "Marketing manager", say: "Publishes content, menus and search words, looks after referral partners, and sees the numbers.", may: whole(["content.publish", "menus.publish", "search.publish", "reviews.decide", "referrals.manage", "reports.see"]) },
  support: { name: "Customer support", say: "Answers customers, and sees orders, customers, products and amounts for it.", may: whole(["support.answer", "orders.see", "customers.see", "products.see", "money.see"]) },
  fulfilment: { name: "Fulfilment staff", say: "Sees orders and stock, to pack and send. No amounts, and no list of customers.", may: whole(["orders.see", "products.see"]) },
  publisher: { name: "Publisher", say: "Changes and publishes everything customers read.", may: whole([...PUBLISHES, "reviews.decide", "reports.see"]) },
  editor: { name: "Draft editor", say: "Changes everything customers read, as drafts only.", may: whole([...EDITS, "reports.see"]) },
} as const satisfies Record<string, { name: string; say: string; may: readonly Permission[] }>
export type Role = keyof typeof READY
export const ROLES = Object.keys(READY) as Role[]
export const isRole = (x: unknown): x is Role => typeof x === "string" && Object.hasOwn(READY, x)
