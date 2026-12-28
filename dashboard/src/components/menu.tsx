import type { CollectionSlug, ServerProps } from "payload"
import { isOwner, opensShops, ownsSome, somewhere } from "../access"
import { businessesOn } from "../businesses"
import { EDITS, type Permission, READS } from "../permissions"
import type { IconName } from "./icons"
import { type Item, Menu } from "./menu-links"
import { ON_PEOPLE } from "./people"
import { deliveryOn } from "../delivery"
import { joiningOn } from "../joining"
import { goodsOn } from "../goods"
import { offersOn } from "../offers"
import { openingOn } from "../opening"
import { privacyOn } from "../privacy"
import { reportsOn } from "../profit"
import { takesSellers } from "../sellers"

/** The pages of the dashboard's own, or the slug of a list that Payload keeps. `for`: one of these is needed somewhere. Without it, the list says for itself who may see it (`hidden`). */
type Entry = { name: string; icon: IconName; for?: Permission | readonly Permission[]; /** Left out while this says no. */ on?: (props: ServerProps) => boolean | Promise<boolean> } & ({ to: string } | { list: CollectionSlug })
const GROUPS: { name?: string; items: Entry[] }[] = [
  { items: [{ name: "Your work", icon: "home", to: "/admin" }] },
  { name: "Selling", items: [{ name: "Customers' questions", icon: "requests", to: "/admin/requests", for: "support.answer" }, { name: "Asked for", icon: "wants", to: "/admin/wants", for: ["wants.manage", "support.answer"] }, { name: "Orders", icon: "orders", to: "/admin/orders", for: "orders.see" }, { name: "Customers", icon: "customers", to: "/admin/customers", for: "customers.see" }, { name: "Products", icon: "products", to: "/admin/shop-products", for: "products.see" }, { name: "Sellers' offers", icon: "offers", to: "/admin/offers", for: "offers.decide", on: offersOn },
    { name: "Reviews", icon: "reviews", list: "reviews", for: ["reviews.decide", "shop.edit"] }, { name: "Ready-made answers", icon: "answers", list: "ready-answers", for: "support.answer" }, { name: "Referral partners", icon: "partners", to: "/admin/referrals", for: ["referrals.manage", "referrals.approve"] }, { name: "Sellers", icon: "sellers", to: "/admin/sellers", for: ["sellers.manage", "sellers.judge"], on: ({ payload, user }) => takesSellers(payload, user) }, { name: "Asking to join", icon: "requests", to: "/admin/joining", for: "sellers.manage", on: ({ payload, user }) => joiningOn() && (isOwner(user) || takesSellers(payload, user)) }, { name: "From visits to orders", icon: "totals", to: "/admin/totals", for: "reports.see" }, { name: "What sells", icon: "sells", to: "/admin/goods", for: "reports.see", on: goodsOn }, { name: "Sales and profit", icon: "money", to: "/admin/profit", for: "reports.see", on: reportsOn }] },
  { name: "Words and pictures", items: [{ name: "All texts", icon: "texts", to: "/admin/texts", for: EDITS }, { name: "Pages", icon: "pages", list: "pages", for: EDITS }, { name: "Articles", icon: "articles", list: "articles", for: EDITS }, { name: "Topics", icon: "topics", list: "topics", for: EDITS }, { name: "Menus", icon: "menus", list: "menus", for: EDITS }, { name: "Pictures", icon: "pictures", list: "pictures", for: EDITS }] },
  { name: "Shops", items: [{ name: "Set up and publish", icon: "setup", to: "/admin/setup", for: EDITS }, { name: "Open a new shop", icon: "shops", to: "/admin/open", on: ({ user }) => openingOn() && opensShops(user) }, { name: "Money and plan", icon: "money", to: "/admin/money", on: ({ user }) => openingOn() && ownsSome(user) }, { name: "Deliveries", icon: "delivery", to: "/admin/delivery", on: ({ user }) => deliveryOn() && ownsSome(user) }, { name: "Plans", icon: "setup", to: "/admin/plans", on: ({ user }) => openingOn() && isOwner(user) }, { name: "Shops", icon: "shops", list: "shops", for: READS }, { name: "Domains", icon: "domains", list: "domains", for: READS }, { name: "Customers of other shops", icon: "visiting", list: "shop-access", for: READS }, { name: "Customer accounts of new shops", icon: "customers", list: "shop-accounts", on: ({ user }) => isOwner(user) }, { name: "Brands", icon: "brands", list: "brands" }, { name: "People and shops", icon: "people", to: "/admin/people", for: ON_PEOPLE }, { name: "Who did what", icon: "history", list: "history" }, { name: "What you may do", icon: "staff", to: "/admin/access" }] },
  { name: "Platform", items: [{ name: "Staff", icon: "staff", list: "staff" }, { name: "Businesses and their people", icon: "people", to: "/business", on: ({ user }) => isOwner(user) && businessesOn() }, { name: "Keys", icon: "keys", list: "keys" }, { name: "One person’s data", icon: "people", to: "/admin/privacy", on: ({ user }) => privacyOn() && isOwner(user) }] },
]
/** Chosen on the server, where the person's permissions are. It is only which links to show: every page and list asks access.ts again. */
export async function MenuTop(props: ServerProps) {
  const { user } = props
  const item = (x: Entry): Item => ("list" in x ? { name: x.name, icon: x.icon, to: `/admin/collections/${x.list}`, list: x.list } : { name: x.name, icon: x.icon, to: x.to })
  const shown = async (x: Entry) => (!x.for || somewhere(user, x.for)) && (await x.on?.(props) ?? true)
  const groups = await Promise.all(GROUPS.map(async (g) => { const show = await Promise.all(g.items.map(shown)); return { name: g.name, items: g.items.filter((_, i) => show[i]).map(item) } }))
  return <Menu groups={groups} />
}
