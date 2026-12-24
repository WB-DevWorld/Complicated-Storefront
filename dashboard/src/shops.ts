import { countries as world } from "countries-list"
import type { Block, CollectionConfig, Field, GroupField, TextFieldSingleValidation } from "payload"
import { type Design, DESIGNS, FONTS, WORDS } from "@/settings/brand"
import { regionsOf } from "@/lib/regions"
import { PROMISE_ICONS, TARGET } from "@/settings/content"
import { DAYS, MARKS, SPANS, TIME } from "@/settings/signals"
import { themeSettings, wrongIn } from "@/themes/settings"
import { changeIn, guardPublic, inMyShops, isOwner, nobody, noteDraft, ownerEdits, ownerField, ownerOnly, restoring } from "./access"
import { check, previewLink, remember } from "./publish"
import { written } from "./writing"

export const fits = (rule: RegExp, say: string): TextFieldSingleValidation => (v, { required }) => (!v ? (required ? "Please fill this in" : true) : rule.test(v) || say)
const colour = (name: string, label: string): Field => ({ name, label, type: "text", required: true, admin: { width: "33%", placeholder: "#1246AB", components: { afterInput: ["/components/swatch#Swatch"] } }, validate: fits(/^#[0-9a-fA-F]{6}$/, "A colour such as #1246AB") })
const HTTPS = /^https:\/\/[^\s/]+\.[^\s]+$/, KEY_NAME = /^[A-Z][A-Z0-9_]*$/
const https = fits(HTTPS, "An address that starts with https://")
export const target = fits(TARGET, "A page of the shop, such as /pages/returns, or an address that starts with https://")
const keyName = (name: string, label: string, required = false): Field => ({ name, label, type: "text", required, validate: fits(KEY_NAME, "The NAME of a setting on the server, in capitals. Never the key itself.") })
const choices = (names: Record<string, string>) => Object.entries(names).map(([value, label]) => ({ label, value }))
const LISTS = { category: "Category", collection: "Collection", brand: "Brand" }
const languages = [{ label: "English", value: "en" }, { label: "French", value: "fr" }]
const countries = Object.entries(world).map(([code, c]) => ({ label: `${c.name} (${code})`, value: code.toLowerCase() })).sort((a, b) => a.label.localeCompare(b.label))
const hosts = (label: string): Field => ({ name: "hosts", label, type: "array", fields: [{ name: "host", type: "text", required: true, validate: fits(/^[a-z0-9.-]+(:\d+)?$/, "Only the host name, such as shop.example.com") }] })
const links = (name: string, label: string): Field => ({ name, label, type: "array", maxRows: 12, labels: { singular: "Link", plural: "Links" }, fields: [{ type: "row", fields: [
  { name: "label", type: "text", localized: true, required: true, maxLength: 60 }, { name: "to", label: "Goes to", type: "text", required: true, validate: target }] }] })

/** Only this shop's own pictures are offered. */
const picture = (name: string, label: string, description?: string): Field => ({ name, label, type: "upload", relationTo: "pictures", filterOptions: ({ id }) => (id ? { shop: { equals: id } } : false), admin: { description } })
const handle = (what: string): Field => ({ name: "handle", label: `${what} in Medusa`, type: "text", required: true, admin: { placeholder: "hand-tools", description: "The last part of its address in the shop. While the shop has no such one, or it has fewer than two products, the row doesn't show." }, validate: fits(/^[^\s/?#]+$/, "Only the last part of the address, such as hand-tools") })
const title: Field = { name: "title", type: "text", localized: true, maxLength: 80, admin: { description: "Empty: its own name." } }
const bannerFields: Field[] = [
  { name: "title", type: "text", localized: true, required: true, maxLength: 80 }, { name: "text", type: "textarea", localized: true, maxLength: 240 },
  picture("picture", "Picture", "Wide pictures fit best. Keep words out of the picture: phones make them too small to read."),
  { type: "row", fields: [{ name: "label", label: "Words on the button", type: "text", localized: true, maxLength: 60 }, { name: "to", label: "The button goes to", type: "text", validate: target }] }]
/** The parts a home page can have. Each slug is a `kind` in the shop's settings/content.ts. */
const homeParts: Block[] = [
  { slug: "banner", labels: { singular: "Banner", plural: "Banners" }, fields: bannerFields },
  { slug: "banners", labels: { singular: "Several banners side by side", plural: "Several banners side by side" }, fields: [{ name: "banners", label: false, type: "array", required: true, minRows: 1, maxRows: 4, labels: { singular: "Banner", plural: "Banners" }, fields: bannerFields }] },
  { slug: "promises", labels: { singular: "Short promises", plural: "Short promises" }, fields: [{ name: "promises", label: false, type: "array", required: true, minRows: 1, maxRows: 6, labels: { singular: "Promise", plural: "Promises" }, admin: { description: "Such as how you deliver, how customers pay and which brands you sell. Three or four fit best. Write only what the shop really does." }, fields: [
    { type: "row", fields: [{ name: "title", type: "text", localized: true, required: true, maxLength: 60 }, { name: "icon", label: "Drawing", type: "select", options: choices(PROMISE_ICONS) }] },
    { name: "text", type: "text", localized: true, maxLength: 140 }, { name: "to", label: "Goes to", type: "text", validate: target }] }] },
  { slug: "words", labels: { singular: "Text", plural: "Texts" }, fields: [{ name: "title", type: "text", localized: true, maxLength: 120 }, { name: "body", label: "Text", type: "richText", localized: true, required: true, editor: written() }] },
  { slug: "categories", labels: { singular: "All categories", plural: "All categories" }, fields: [] },
  { slug: "newest", labels: { singular: "New products", plural: "New products" }, fields: [] },
  { slug: "shelves", labels: { singular: "A row for each category", plural: "Rows for each category" }, fields: [] },
  { slug: "articles", labels: { singular: "Newest articles", plural: "Newest articles" }, fields: [title] },
  { slug: "category", labels: { singular: "Row of one category", plural: "Rows of one category" }, fields: [{ type: "row", fields: [handle("Category"), title] }] },
  { slug: "collection", labels: { singular: "Row of one collection", plural: "Rows of one collection" }, fields: [{ type: "row", fields: [handle("Collection"), title] }] },
]

const WEEK: Record<(typeof DAYS)[number], string> = { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" }
const days: Field = { name: "days", type: "select", hasMany: true, required: true, options: choices(WEEK) }
const time = (name: string, label: string, placeholder: string): Field => ({ name, label, type: "text", required: true, admin: { placeholder }, validate: fits(TIME, "A time such as 07:30") })
/** One thing the shop may show: a switch, and what goes with it only while it is on. */
const part = (name: string, label: string, on: string, description: string, fields: Field[]): Field => ({ name, label, type: "group", fields: [
  { name: "on", label: on, type: "checkbox", defaultValue: false, admin: { description } },
  ...fields.map((f) => ({ ...f, admin: { ...("admin" in f ? f.admin : {}), condition: (_: unknown, group: { on?: boolean } | undefined) => Boolean(group?.on) } }) as Field)] })
const signals: Field[] = [
  part("sold", "Sold", "Show how many were sold", "Counted from the orders customers make here, since counting began. Refunds and cancelled orders are not taken off yet. Nobody can type this number.", [
    { type: "row", fields: [{ name: "least", label: "Only from this many pieces", type: "number", min: 1, admin: { placeholder: "10" } }, { name: "days", label: "Over the last", type: "select", defaultValue: "30", options: SPANS.map((d) => ({ label: d === 365 ? "Year" : `${d} days`, value: String(d) })) }] }]),
  part("viewing", "Looking now", "Show how many people look at a product now", "Counts the pages that are open at this moment, without knowing whose they are. Nobody can type this number.", [
    { name: "least", label: "Only from this many people", type: "number", min: 2, admin: { placeholder: "3" } }]),
  part("customers", "Customers", "Show how many customers the business has served", "The shop can't count this. Take the number from your own customer records, such as ERPNext, and don't round it up: the shop rounds it down.", [
    { name: "count", label: "Customers in your records", type: "number", min: 1, required: true }]),
  part("sameDay", "Same-day delivery", "Offer delivery on the day of the order", "A promise to customers. It shows only in the country the goods leave from, and only for products that can be ordered.", [
    { name: "areas", label: "Where", type: "text", localized: true, required: true, maxLength: 120, admin: { placeholder: "Accra and Tema" } },
    { type: "row", fields: [time("before", "For orders before", "12:00"), days] },
    { name: "to", label: "The shop's page about it", type: "text", admin: { placeholder: "/pages/delivery" }, validate: target }]),
  { name: "area", label: "Where your own riders go", type: "text", localized: true, maxLength: 60, admin: { placeholder: "Greater Accra", description: "The product page then asks whether an order goes there or farther away, and shows what goes for each. Medusa's own answer comes first once it sends one." } },
  part("google", "Reviews on Google", "Show the business's reviews on Google", "Copy the figures from your page on Google and keep them up to date: customers can open that page and compare.", [
    { name: "url", label: "Your page on Google", type: "text", required: true, validate: https },
    { type: "row", fields: [{ name: "rating", label: "Rating there", type: "number", min: 1, max: 5, admin: { step: 0.1, placeholder: "4.6" } }, { name: "count", label: "Number of reviews there", type: "number", min: 1 }] }]),
  { name: "marks", label: "Cards and wallets", type: "select", hasMany: true, options: MARKS.map((m) => ({ label: { visa: "Visa", mastercard: "Mastercard", mtn: "MTN MoMo", telecel: "Telecel Cash", airteltigo: "AirtelTigo Money" }[m], value: m })), admin: { description: "Shown as small marks. Tick only what your payment page really takes. None: the names of the ways to pay show instead." } },
  part("place", "Store", "Show the store's address and opening times", "A day you leave out shows as closed. It shows only in the country the goods leave from.", [
    { name: "address", type: "text", required: true, maxLength: 300 },
    { name: "map", label: "Its address on a map site", type: "text", admin: { description: "Left empty, the link searches the map for the address above." }, validate: https },
    { name: "hours", label: "Opening times", type: "array", maxRows: 7, labels: { singular: "Time", plural: "Times" }, fields: [{ type: "row", fields: [days, time("from", "Opens", "07:00"), time("to", "Closes", "17:30")] }] }]),
  { name: "business", label: "Businesses may ask for trade prices", type: "checkbox", defaultValue: true, admin: { description: "Shows the invitation and its form once the shop's server knows where to send the requests and customers can sign in. Until then nothing shows." } },
]

const owners = (group: { name: string; label: false; fields: Field[] }): GroupField => ({ ...group, type: "group", access: { create: ownerField, update: ownerEdits } })

export const Shops: CollectionConfig = {
  slug: "shops",
  labels: { singular: "Shop", plural: "Shops" },
  admin: {
    useAsTitle: "name", defaultColumns: ["name", "key", "_status", "updatedAt"],
    description: "Save a draft, look at the preview, then publish. The shop shows what you publish within about 15 seconds. Prices, stock and products are not here: they come from ERPNext, the PIM and Medusa.",
    preview: (doc) => previewLink(String(doc.key)),
  },
  versions: { maxPerDoc: 0, drafts: true },
  // Never deleted: unpublish it. Its history and its pages stay.
  access: { create: ownerOnly, read: inMyShops("id"), readVersions: inMyShops("parent"), update: changeIn("id"), delete: nobody },
  hooks: {
    beforeOperation: [noteDraft],
    beforeChange: [async ({ req, data, originalDoc }) => {
      guardPublic(req, originalDoc?.id, data._status)
      await remember(req, originalDoc?.id)
      // Somebody who isn't the owner brings back an old look, never an old address or an old way to pay.
      const kept = originalDoc && req.context.isRestoringVersion && !isOwner(req.user) ? { address: originalDoc.address, selling: originalDoc.selling, connection: originalDoc.connection } : {}
      return { ...data, ...kept, key: originalDoc?.key ?? data.key, changedBy: req.user?.id ?? null }
    }],
    afterChange: [async ({ req, doc }) => { if (!req.context.draftOnly || doc._status === "published") await check(req, doc.id) }],
  },
  fields: [
    { type: "row", fields: [
      { name: "name", type: "text", required: true, admin: { description: "The name customers see." } },
      { name: "key", label: "Short name", type: "text", required: true, unique: true, index: true, access: { update: restoring }, admin: { description: "Small letters, such as cetech. It can't be changed later." },
        validate: fits(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Small letters, numbers and single dashes") },
    ] },
    { name: "changedBy", type: "relationship", relationTo: "staff", access: { create: () => false, update: () => false }, admin: { position: "sidebar", readOnly: true } },
    { type: "tabs", tabs: [
      { label: "Look and contact", fields: [{ name: "look", label: false, type: "group", fields: [
        { name: "words", label: "What customers fill, and what they keep for later", type: "select", defaultValue: "basket", required: true, options: choices(WORDS), admin: { description: "English only." } },
        { name: "design", type: "select", defaultValue: "market", required: true, options: choices(DESIGNS), admin: { description: "The layout and shapes of the whole shop. The colours, fonts, logo and words below work with every design. Look at the preview before you publish." } },
        // One place for the settings of every design: which ones there are is the theme's business (src/themes/settings.ts), so a new setting needs no step in the database.
        { name: "themeSettings", label: "Settings of the design", type: "json", admin: { components: { Field: "/components/theme-settings#ThemeSettings" } },
          validate: (value, { siblingData }) => { const design = (siblingData as { design?: Design }).design, settings = design && themeSettings[design]; return (settings && wrongIn(settings, (value as Record<string, Record<string, string>> | null)?.[design])) || true } },
        { type: "row", fields: [colour("primary", "Main colour"), colour("accent", "Second colour"), colour("header", "Header colour")] },
        { name: "fonts", type: "select", defaultValue: "system", required: true, options: choices(FONTS) },
        { name: "tagline", label: "One line under the name on the home page", type: "text", localized: true, maxLength: 160 },
        { type: "row", fields: [picture("logo", "Logo", "Shown 40 pixels high. A see-through background works best."), picture("icon", "App icon", "A square picture, at least 512 × 512. Used on a phone's home screen.")] },
        { name: "logoUrl", label: "Or the address of a logo on another site", type: "text", validate: https, admin: { condition: (_, look) => !look?.logo } },
        { type: "row", fields: [
          { name: "phone", type: "text", validate: fits(/^\+?[0-9 ()-]{6,20}$/, "A phone number, such as +233 20 000 0000") },
          { name: "whatsapp", label: "WhatsApp", type: "text", validate: fits(/^\d{8,15}$/, "Only digits, with the country's code, such as 233200000000") },
          { name: "email", type: "email" },
        ] },
        { name: "sameAs", label: "The brand's pages elsewhere", type: "array", labels: { singular: "Page", plural: "Pages" }, admin: { initCollapsed: true, description: "Facebook, YouTube and so on. Search engines use them to know the brand." }, fields: [{ name: "url", type: "text", required: true, validate: https }] },
        { type: "collapsible", label: "On a phone's home screen", admin: { initCollapsed: true }, fields: [
          { name: "appName", label: "Name under the icon", type: "text", maxLength: 30 },
          { name: "icons", type: "group", admin: { description: "Only when the app icon above is empty. Give both sizes, or neither. With neither, the shop draws letters on the main colour." }, fields: [
            { name: "small", label: "192 × 192", type: "text", validate: https }, { name: "large", label: "512 × 512", type: "text", validate: https }, { name: "maskable", label: "512 × 512 with space around it", type: "text", validate: https }] },
        ] },
      ] }] },
      { label: "Words and links", description: "Pages such as delivery or returns are under Pages, and articles under Articles, on the left.", fields: [{ name: "content", label: false, type: "group", fields: [
        { name: "notice", label: "Notice above every page", type: "text", localized: true, maxLength: 200 },
        { name: "noticeTo", label: "The notice goes to", type: "text", validate: target },
        links("menu", "Links in the menu, after the categories"), links("footer", "Links at the bottom of every page"),
        { name: "home", label: "Home page", type: "blocks", maxRows: 20, labels: { singular: "Part", plural: "Parts" }, blocks: homeParts, admin: { description: "The parts under the shop's name, from top to bottom. Leave it empty for the usual page: categories, new products, a row for each category, and the newest articles once there are any." } },
      ] }] },
      { label: "Trust and service", description: "What customers see beside a product. Each part is off until you switch it on. Reviews are under Countries and payment.", fields: [{ name: "signals", label: false, type: "group", fields: signals }] },
      { label: "Search engines", fields: [{ name: "search", label: false, type: "group", fields: [
        { name: "advice", type: "ui", admin: { components: { Field: "/components/advice#ShopAdvice" } } },
        { name: "homeTitle", label: "Title of the home page", type: "text", localized: true, admin: { description: "{shop} and {country} are filled in." } },
        { name: "homeDescription", label: "Description of the home page", type: "textarea", localized: true },
        { name: "about", label: "About the business, in one or two true sentences", type: "textarea" },
        { name: "lists", label: "Categories, collections and brands", type: "array", maxRows: 2000, labels: { singular: "List", plural: "Lists" }, admin: { description: "Your own words and picture for one list of products. What you leave empty is written from the products themselves." }, fields: [
          { type: "row", fields: [{ name: "kind", label: "Kind of list", type: "select", required: true, defaultValue: "category", options: choices(LISTS) },
            { name: "handle", label: "Name in its address", type: "text", required: true, admin: { placeholder: "hand-tools" }, validate: fits(/^[^\s/?#]+$/, "Only the last part of the address, such as hand-tools") }] },
          picture("picture", "Picture", "For its tile or circle in the shop. Empty: a picture of one of its products."),
          { name: "title", label: "Title in search results", type: "text", localized: true, maxLength: 120, admin: { description: "About 15 to 65 letters. {shop} and {country} are filled in." } },
          { name: "description", label: "Description in search results", type: "textarea", localized: true, maxLength: 300, admin: { description: "About 70 to 155 letters. {shop} and {country} are filled in." } },
          { name: "intro", label: "Introduction, above the products", type: "textarea", localized: true, maxLength: 1500 },
          { name: "hidden", label: "Keep out of search engines", type: "checkbox", defaultValue: false, admin: { description: "Customers can still open the page." } },
        ] },
        { name: "redirects", label: "Moved pages", type: "array", labels: { singular: "Moved page", plural: "Moved pages" }, fields: [{ type: "row", fields: [
          { name: "from", type: "text", required: true, validate: fits(/^\/[^\s?#]+$/, "Starts with /, such as /gh/en/old") }, { name: "to", type: "text", required: true, validate: fits(/^\/[^\s]+$/, "Starts with /, such as /gh/en/new") }] }] },
      ] }] },
      { label: "Address", description: "Only the platform owner can change this.", fields: [owners({ name: "address", label: false, fields: [
        { name: "publicOrigin", label: "Website customers see", type: "text", required: true, admin: { placeholder: "https://example.com" }, validate: fits(/^https?:\/\/[a-z0-9.-]+(:\d+)?$/, "Such as https://example.com, with nothing after it") },
        { name: "publicPath", label: "Path on that website", type: "text", admin: { placeholder: "/shop", description: "Empty when the shop has the whole website." }, validate: fits(/^(\/[a-z0-9-]+)+$/, "Such as /shop") },
        { ...hosts("Host names that bring visitors to this app"), minRows: 1, required: true } as Field,
        keyName("edgeKeyEnv", "Name of the key that the website in front sends"),
      ] })] },
      { label: "Countries and payment", description: "Only the platform owner can change this. A country under “may pay” takes real money.", fields: [owners({ name: "selling", label: false, fields: [
        { type: "row", fields: [{ name: "defaultLanguage", type: "select", required: true, defaultValue: "en", options: languages }, { name: "languages", type: "select", hasMany: true, required: true, defaultValue: ["en"], options: languages },
          { name: "catalogueLanguage", label: "Language of the product texts", type: "select", options: languages }] },
        { name: "checkoutCountries", label: "Countries that may pay", type: "select", hasMany: true, options: countries },
        { name: "indexedCountries", label: "Countries that search engines may list", type: "select", hasMany: true, options: countries },
        { name: "excludedCountries", label: "Countries with no shop", type: "select", hasMany: true, options: countries },
        { name: "priceCountry", label: "Elsewhere, show the prices of", type: "select", options: countries },
        { name: "shipsFrom", label: "Goods leave from", type: "select", options: countries, admin: { description: "In other countries, customers can order only products that the PIM says may be sent abroad." } },
        { name: "countryLanguages", label: "Languages of one country", type: "array", labels: { singular: "Country", plural: "Countries" }, fields: [{ type: "row", fields: [{ name: "country", type: "select", required: true, options: countries }, { name: "languages", type: "select", hasMany: true, required: true, options: languages }] }] },
        { name: "payments", label: "Ways to pay", type: "array", labels: { singular: "Way to pay", plural: "Ways to pay" }, fields: [
          { type: "row", fields: [{ name: "provider", label: "Provider in Medusa", type: "text", required: true }, { name: "label", label: "Name customers see (English and French)", type: "text", localized: true, required: true }] }, hosts("Sites of its payment page")] },
        { name: "delivery", label: "How customers pay for delivery", type: "group", admin: { description: "Medusa sets the prices and where each choice is offered. This can only leave choices out. Picking up is always offered." }, fields: [
          { type: "row", fields: [
            { name: "order", label: "With the order", type: "checkbox", defaultValue: true, admin: { description: "The agreed fee is part of the total. Switched off, customers outside the rider's regions can only pick up." },
              validate: (v: unknown, { siblingData }: { siblingData: { rider?: boolean | null } }) => Boolean(v || siblingData.rider) || "At least one way must stay on" },
            { name: "rider", label: "Paid to the rider", type: "checkbox", defaultValue: true, admin: { description: "Not in the total: the customer pays the rider on delivery." } }] },
          { name: "riderRegions", label: "Regions where the rider may be paid", type: "select", hasMany: true, options: regionsOf("gh"), admin: { condition: (_, own) => Boolean(own?.rider), description: "Empty: wherever Medusa offers it. Medusa offers it only in Greater Accra at first, so any other region chosen here must be switched on in Medusa too." } },
        ] },
        { name: "reviews", label: "Customers may review what they bought", type: "checkbox", defaultValue: false, admin: { description: "Every review waits under Reviews until somebody here approves it. Switched off, nobody can write one and none show." } },
        { name: "measure", label: "Count visits, baskets and orders", type: "checkbox", defaultValue: false, admin: { description: "Totals of each day, without cookies and without anything about a person. They show under From visits to orders. The shop's privacy page should say so." } },
        { name: "ratesUrl", label: "Address of the exchange rates", type: "text", validate: https },
        { name: "returns", label: "Rule for returns, for search engines", type: "group", admin: { description: "A promise to customers. It must say the same as the shop's page about returns. Without countries, search engines are told nothing." }, fields: [
          { name: "countries", label: "Countries it holds for", type: "select", hasMany: true, options: countries },
          { type: "row", fields: [{ name: "days", label: "Days after delivery (0: nothing can be sent back)", type: "number", min: 0, max: 365 }, { name: "paidBy", label: "Who pays to send it back", type: "select", options: [{ label: "The shop", value: "shop" }, { label: "The customer", value: "customer" }] }] },
          { type: "row", fields: [{ name: "how", label: "How goods come back", type: "select", hasMany: true, options: [{ label: "Sent back", value: "mail" }, { label: "Brought to a store", value: "store" }] },
            { name: "page", label: "The shop's page about it", type: "text", admin: { placeholder: "returns" }, validate: fits(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Only the page's name, such as returns") }] },
        ] },
      ] })] },
      { label: "Connections", description: "Only the platform owner can change this. Write the NAMES of settings on the shop's server here, never a key.", fields: [owners({ name: "connection", label: false, fields: [
        { type: "row", fields: [keyName("urlEnv", "Medusa's address", true), keyName("publishableKeyEnv", "This shop's Medusa key", true), keyName("customerKeyEnv", "Key that proves a customer to Medusa")] },
        { name: "salesChannelId", label: "Medusa sales channel", type: "text" },
        { name: "indexNowKey", label: "IndexNow number", type: "text", admin: { description: "Lets Bing and others hear at once about changed pages. Not a secret: the shop shows it at /indexnow.txt. Make up 32 letters and numbers." }, validate: fits(/^[a-zA-Z0-9-]{8,128}$/, "8 to 128 letters, numbers and dashes") },
        { name: "media", label: "Pictures", type: "group", fields: [hosts("Sites whose pictures may be resized"), { name: "fieldPrefix", label: "How the Bridge's field names begin", type: "text", validate: fits(/^[a-z0-9]+$/, "Small letters and numbers") }, { name: "salesChannelId", label: "Sales channel for pictures", type: "text" }, { name: "offline", label: "Works without a connection", type: "checkbox", defaultValue: true }] },
        { name: "signIn", label: "Customer sign-in with AccessLobby", type: "group", admin: { description: "Leave the client number empty and customers order as guests." }, fields: [
          { name: "clientId", label: "Client number", type: "text" }, { name: "issuer", type: "text", validate: https }, { name: "api", label: "API", type: "text", validate: https }, { name: "website", type: "text", validate: https },
          keyName("privateKeyEnv", "Private key"), { name: "organizations", label: "Business accounts", type: "checkbox", defaultValue: false }] },
        { name: "newsletter", label: "Newsletter", type: "group", admin: { description: "Leave everything empty and the shop shows no sign-up. The addresses are kept in the list software, never here." }, fields: [
          { type: "row", fields: [keyName("urlEnv", "List software's address"), keyName("keyEnv", "The shops' key to it")] },
          { type: "row", fields: [{ name: "list", label: "Number of this shop's list", type: "number", min: 1 }, { name: "from", label: "Sender's address", type: "email" }, { name: "dailyLimit", label: "Confirming emails a day, at most", type: "number", min: 1, admin: { placeholder: "100" } }] }] },
      ] })] },
    ] },
  ],
}
