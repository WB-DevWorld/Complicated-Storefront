import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { postgresAdapter } from "@payloadcms/db-postgres"
import { lexicalEditor } from "@payloadcms/richtext-lexical"
import { buildConfig, defaultLoggerOptions } from "payload"
import { quiet } from "@/lib/collect"
import { Articles } from "./articles"
import { Domains } from "./domains"
import { Brands, Closings } from "./brands"
import { businessEndpoint } from "./businesses"
import { moneyEndpoint } from "./money"
import { receivingEndpoint } from "./receiving"
import { soldEndpoint } from "./sold"
import { tripsEndpoint } from "./trips"
import { History } from "./history"
import { ownLocks } from "./locks"
import { Keys } from "./keys"
import { Menus } from "./menus"
import { migrations } from "./migrations"
import { Pages } from "./pages"
import { Invitations, peopleEndpoints } from "./people"
import { PictureFiles, Pictures } from "./pictures"
import { Referrers } from "./referrers"
import { privacyEndpoint } from "./privacy"
import { Reviews } from "./reviews"
import { importFile } from "./seed"
import { openingPlans, openingStart } from "./opening"
import { startShop } from "./setup-steps"
import { ReadyAnswers, RequestMessages, Requests } from "./requests"
import { WantLines } from "./want-lines"
import { Wants } from "./wants"
import { Roles } from "./roles"
import { sellingEndpoint, sellingPictures } from "./sellers"
import { ShopAccounts } from "./shop-accounts"
import { sellingOfferEndpoints } from "./selling-offers"
import { sellingWaysEndpoint } from "./selling-ways"
import { Shops } from "./shops"
import { Staff } from "./staff"
import { Topics } from "./topics"
import { TotalBatches, TotalRows } from "./totals"
import { Visiting } from "./visiting"

const here = dirname(fileURLToPath(import.meta.url))
export default buildConfig({
  secret: process.env.DASHBOARD_SECRET ?? "",
  serverURL: process.env.DASHBOARD_ORIGIN ?? "",
  // New ones go last: the database numbers its indexes in this order.
  collections: [Shops, Domains, Pages, Articles, Pictures, Reviews, Staff, Keys, PictureFiles, TotalRows, TotalBatches, Brands, History, Closings, Invitations, Roles, Topics, Visiting, Menus, Referrers, Requests, RequestMessages, ReadyAnswers, Wants, WantLines, ShopAccounts],
  endpoints: [...peopleEndpoints, startShop, openingStart, openingPlans, sellingEndpoint, businessEndpoint, moneyEndpoint, receivingEndpoint, soldEndpoint, tripsEndpoint, privacyEndpoint, ...sellingOfferEndpoints, sellingWaysEndpoint, ...sellingPictures],
  upload: { limits: { fileSize: 15_000_000 }, abortOnLimit: true, responseOnLimit: "This picture is larger than 15 MB. Make it smaller first." },
  localization: { locales: [{ code: "en", label: "English" }, { code: "fr", label: "French" }], defaultLocale: "en", fallback: false },
  editor: lexicalEditor(),
  db: postgresAdapter({ pool: { connectionString: process.env.DATABASE_URL }, push: false, migrationDir: resolve(here, "migrations"), prodMigrations: migrations }),
  i18n: { translations: { en: {
    general: { duplicate: "Make a copy", successfullyDuplicated: "This is the copy. Give it its own name.", noLabel: "None", newLabel: "New {{label}}", resetPreferences: "Forget my settings", resetPreferencesDescription: "Puts back your own settings of this dashboard, such as an open or closed menu. Nothing in a shop changes.", locale: "Language", locales: "Languages", untitled: "No name yet", payloadSettings: "Your settings", adminTheme: "Light or dark", dashboard: "Home", createNew: "New", createNewLabel: "New {{label}}", creatingNewLabel: "New {{label}}", lastModified: "Last changed", updatedAt: "Last changed", createdAt: "Made", created: "Made", noResults: "Nothing here yet, or nothing fits your search.", noResultsFound: "Nothing here yet", noResultsDescription: "When there is something, or something that fits your search, it shows here.", perPage: "On a page: {{limit}}", notFound: "Not found", nothingFound: "Not found", sorryNotFound: "This page doesn't exist, or it belongs to a shop you don't work in.", columns: "What to show", filters: "Filter", backToDashboard: "Back to Home" },
    version: { draftHasPublishedVersion: "Changes not public yet", changed: "Changes not public yet", versions: "History", version: "Version", saveDraft: "Save draft", publishChanges: "Publish", currentDraft: "Newest draft", currentlyPublished: "Public now", currentPublishedVersion: "Public now", previouslyPublished: "Was public", previouslyDraft: "Was a draft", versionID: "Number", revertToPublished: "Undo changes" },
    fields: { chooseFromExisting: "Choose one you have" },
  } } },
  graphQL: { disable: true },
  telemetry: false,
  // As Payload has it, but an error leaves out what somebody typed.
  logger: { options: { hooks: { logMethod(said, print) { const [first] = said as unknown[]; print.apply(this, (first && typeof first === "object" && "err" in first ? [{ ...first, err: quiet(first.err) }, ...said.slice(1)] : said.map((x: unknown) => quiet(x))) as typeof said) } } }, destination: defaultLoggerOptions },
  onInit: (payload) => importFile(payload),
  typescript: { outputFile: resolve(here, "payload-types.ts") },
  admin: {
    user: "staff",
    dateFormat: "d MMM yyyy, HH:mm",
    avatar: "default", // Payload's own choice asks gravatar.com about every person
    importMap: { baseDir: here, importMapFile: resolve(here, "app/(payload)/admin/importMap.js") },
    meta: { titleSuffix: " | Storefronts", robots: "noindex, nofollow" },
    components: { providers: ["/components/names#Names"], views: { dashboard: { Component: "/components/home#Home" }, totals: { path: "/totals", exact: true, Component: "/components/totals#TotalsPage", meta: { title: "From visits to orders" } }, goods: { path: "/goods", exact: true, Component: "/components/goods#GoodsPage", meta: { title: "What sells" } }, privacy: { path: "/privacy", exact: true, Component: "/components/privacy#PrivacyPage", meta: { title: "One person’s data" } }, profit: { path: "/profit", exact: true, Component: "/components/profit#ProfitPage", meta: { title: "Sales and profit" } }, texts: { path: "/texts", exact: true, Component: "/components/overview#OverviewPage", meta: { title: "All texts" } }, open: { path: "/open", exact: true, Component: "/components/opening#OpenPage", meta: { title: "Open a new shop" } }, plans: { path: "/plans", exact: true, Component: "/components/opening#PlansPage", meta: { title: "Plans" } }, money: { path: "/money", exact: true, Component: "/components/opening#MoneyPage", meta: { title: "Money and plan" } }, delivery: { path: "/delivery", exact: true, Component: "/components/delivery#DeliveryPage", meta: { title: "Deliveries" } }, setup: { path: "/setup", exact: true, Component: "/components/setup#SetupPage", meta: { title: "Set up and publish" } }, people: { path: "/people", exact: true, Component: "/components/people#PeoplePage", meta: { title: "People and shops" } }, access: { path: "/access", exact: true, Component: "/components/mine#MinePage", meta: { title: "What you may do" } },
      requests: { path: "/requests", exact: true, Component: "/components/requests#RequestsPage", meta: { title: "Customers' questions" } }, wants: { path: "/wants", exact: true, Component: "/components/wants#WantsPage", meta: { title: "Asked for" } }, orders: { path: "/orders", exact: true, Component: "/components/orders#OrdersPage", meta: { title: "Orders" } }, customers: { path: "/customers", exact: true, Component: "/components/orders#CustomersPage", meta: { title: "Customers" } }, products: { path: "/shop-products", exact: true, Component: "/components/orders#ProductsPage", meta: { title: "Products" } }, offers: { path: "/offers", exact: true, Component: "/components/offers#OffersPage", meta: { title: "Sellers' offers" } }, referrals: { path: "/referrals", exact: true, Component: "/components/referrals#ReferralsPage", meta: { title: "Referral partners" } }, sellers: { path: "/sellers", exact: true, Component: "/components/sellers#SellersPage", meta: { title: "Sellers" } }, joining: { path: "/joining", exact: true, Component: "/components/joining#JoiningPage", meta: { title: "Asking to join" } } }, beforeNavLinks: ["/components/menu#MenuTop"], beforeLogin: ["/components/login#SignIn"], logout: { Button: "/components/sign-out#SignOut" }, actions: ["/components/renew#Renew", "/components/way-back#WayBack", "/components/help#HelpHere"], graphics: { Logo: "/components/login#Logo", Icon: "/components/login#Icon" } },
  },
}).then(ownLocks)
