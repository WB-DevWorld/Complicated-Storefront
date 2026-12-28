import { deliveryWork } from "./delivery"
import { openingWork } from "./opening"
import { calledNow } from "./called"
import { countries as world } from "countries-list"
import type { Block, CollectionConfig, Field, FieldAccess, GroupField } from "payload"
import { type Design, DESIGNS, FONTS, WORDS } from "@/settings/brand"
import { regionsOf } from "@/lib/regions"
import { PROMISE_ICONS } from "@/settings/content"
import { searchSettings, wordsIn } from "@/settings/search"
import { DAYS, MARKS, SPANS, TIME } from "@/settings/signals"
import { themeSettings, wrongIn } from "@/themes/settings"
import { changeIn, covers, goesPublic, guardPublic, idOf, inShopsWith, isOwner, may, nobody, noteDraft, ownerEdits, ownerField, ownerOnly, refuse, restoring } from "./access"
import { type Area, READS } from "./permissions"
import { closing } from "./brands"
import { freeName, untilPublic, wasPublic } from "./copies"
import { typedHosts, withPlatformAddress } from "./hosts"
import { orderEndpoints } from "./orders"
import { spendingEndpoint } from "./profit"
import { requestEndpoints } from "./requests"
import { tradeEndpoints } from "./trade"
import { setupEndpoints } from "./setup-steps"
import { offerEndpoints } from "./offers"
import { partnerEndpoints } from "./partners"
import { sellerEndpoints } from "./sellers"
import { wantEndpoints } from "./wants"
import { notePublic } from "./history"
import { activitySheet } from "./activity"
import { leaving } from "./leaving"
import { findProducts, linkProducts, places } from "./places"
import { keepsApart } from "./same-shop"
import { check, remember, rememberAddress, shopLink } from "./publish"
import { spokenIn } from "./record"
import { readiness } from "./ready"
import { fits, goes, named, target } from "./rules"
import { reseal } from "./sealed"
import { written } from "./writing"

const colour = (name: string, label: string): Field => ({ name, label, type: "text", required: true, admin: { width: "33%", placeholder: "#1246AB", className: "colour", components: { afterInput: ["/components/swatch#Swatch"] } }, validate: fits(/^#[0-9a-fA-F]{6}$/, "A colour such as #1246AB") })
const HTTPS = /^https:\/\/[^\s/]+\.[^\s]+$/, KEY_NAME = /^[A-Z][A-Z0-9_]*$/
const https = fits(HTTPS, "An address that starts with https://")
const site = fits(/^https:\/\/[a-z0-9.-]+(:\d+)?$/, "Such as https://example.com, with nothing after it")
const keyName = (name: string, label: string, required = false): Field => ({ name, label, type: "text", required, validate: fits(KEY_NAME, "The NAME of a setting on the server, in capitals. Never the key itself.") })
const choices = (names: Record<string, string>) => Object.entries(names).map(([value, label]) => ({ label, value }))
const LISTS = { category: "Category", collection: "Collection", brand: "Brand" }
const languages = [{ label: "English", value: "en" }, { label: "French", value: "fr" }]
const countries = Object.entries(world).map(([code, c]) => ({ label: `${c.name} (${code})`, value: code.toLowerCase() })).sort((a, b) => a.label.localeCompare(b.label))
const hosts = (label: string, rule = /^[a-z0-9.-]+(:\d+)?$/): Field => ({ name: "hosts", label, type: "array", labels: { singular: "Host name", plural: "Host names" }, admin: { components: named("Host name") }, fields: [{ name: "host", type: "text", required: true, validate: fits(rule, "Only the host name, such as shop.example.com") }] })
const links = (name: string, label: string, description: string): Field => ({ ...by("menus"), name, label, type: "array", maxRows: 12, labels: { singular: "Link", plural: "Links" }, admin: { components: named("Link"), description }, fields: [{ type: "row", fields: [
  { name: "label", label: "Words", type: "text", localized: true, required: true, maxLength: 60 }, { name: "to", label: "Goes to", type: "text", required: true, maxLength: 500, validate: target, admin: goes }] }] })

/** What is one brand's own. A new shop made as a copy of another starts without it: no pictures, contact details, addresses, ways to pay or keys. */
const ownOnly = { disableDuplicate: true } as const
/** Only this shop's own pictures are offered: of the shop whose form this is, or whose page. */
const picture = (name: string, label: string, description?: string): Field => ({ ...ownOnly, name, label, type: "upload", relationTo: "pictures", filterOptions: ({ id, data }) => { const shop = idOf(data?.shop) ?? id; return shop ? { shop: { equals: shop } } : false }, admin: { description } })
const handle = (what: "Category" | "Collection"): Field => ({ name: "handle", label: `${what} in Medusa`, type: "text", required: true, maxLength: 200, admin: { placeholder: "hand-tools", components: { afterInput: [{ path: "/components/places#ListPlaces", clientProps: { of: what.toLowerCase() } }] }, description: "The last part of its address in the shop. While the shop has no such one, or it has fewer than two products, the row doesn't show." }, validate: fits(/^[^\s/?#]+$/, "Only the last part of the address, such as hand-tools") })
const title: Field = { name: "title", type: "text", localized: true, maxLength: 80, admin: { description: "Empty: its own name." } }
/** For a part that fills itself. */
const note = (say: string): Field => ({ name: "note", type: "ui", admin: { components: { Field: { path: "/components/note#Note", clientProps: { say } } } } })
const bannerFields: Field[] = [
  { name: "title", type: "text", localized: true, required: true, maxLength: 80 }, { name: "text", type: "textarea", localized: true, maxLength: 240 },
  picture("picture", "Picture", "Wide pictures fit best. Keep words out of the picture: phones make them too small to read."),
  { type: "row", fields: [{ name: "label", label: "Words on the button", type: "text", localized: true, maxLength: 60 }, { name: "to", label: "The button goes to", type: "text", maxLength: 500, validate: target, admin: goes }] }]
/** The parts a home page or a landing page can have. Each slug is a `kind` in the shop's settings/content.ts. */
const homeParts: Block[] = ([
  { slug: "banner", labels: { singular: "Banner", plural: "Banners" }, fields: bannerFields },
  { slug: "banners", labels: { singular: "Several banners side by side", plural: "Several banners side by side" }, fields: [{ name: "banners", label: false, type: "array", required: true, minRows: 1, maxRows: 4, labels: { singular: "Banner", plural: "Banners" }, admin: { components: named("Banner") }, fields: bannerFields }] },
  { slug: "promises", labels: { singular: "Short promises", plural: "Short promises" }, fields: [{ name: "promises", label: false, type: "array", required: true, minRows: 1, maxRows: 6, labels: { singular: "Promise", plural: "Promises" }, admin: { components: named("Promise"), description: "Such as how you deliver, how customers pay and which brands you sell. Three or four fit best. Write only what the shop really does." }, fields: [
    { type: "row", fields: [{ name: "title", type: "text", localized: true, required: true, maxLength: 60 }, { name: "icon", label: "Drawing", type: "select", options: choices(PROMISE_ICONS) }] },
    { name: "text", type: "text", localized: true, maxLength: 140 }, { name: "to", label: "Goes to", type: "text", maxLength: 500, validate: target, admin: goes }] }] },
  { slug: "words", labels: { singular: "Text", plural: "Texts" }, fields: [{ name: "title", type: "text", localized: true, maxLength: 120 }, { name: "body", label: "Text", type: "richText", localized: true, required: true, editor: written() }] },
  { slug: "categories", labels: { singular: "All categories", plural: "All categories" }, fields: [note("Fills itself: a tile for every category that has products. A category's picture is under Search engines, Categories, collections and brands.")] },
  { slug: "newest", labels: { singular: "New products", plural: "New products" }, fields: [note("Fills itself with the products that were added last.")] },
  { slug: "shelves", labels: { singular: "A row for each category", plural: "Rows for each category" }, fields: [note("Fills itself: one row of products for each main category.")] },
  { slug: "articles", labels: { singular: "Newest articles", plural: "Newest articles" }, fields: [title] },
  { slug: "category", labels: { singular: "Row of one category", plural: "Rows of one category" }, fields: [{ type: "row", fields: [handle("Category"), title] }] },
  { slug: "collection", labels: { singular: "Row of one collection", plural: "Rows of one collection" }, fields: [{ type: "row", fields: [handle("Collection"), title] }] },
] as Block[]).map((b) => ({ ...b, admin: { disableBlockName: true, components: { Label: { path: "/components/row#PartName", clientProps: { what: b.labels!.singular as string } } } } }))

/** For a page: a copy of one stays in its shop, so it keeps its pictures. */
const kept = (f: Field): Field => { const { disableDuplicate: _, ...rest } = f as Field & { disableDuplicate?: boolean }; return ("fields" in rest && Array.isArray(rest.fields) ? { ...rest, fields: rest.fields.map(kept) } : rest) as Field }
export const pageParts: Block[] = homeParts.map((b) => ({ ...b, fields: b.fields.map(kept) }))

/** One matter of a long list, closed until somebody needs it. */
const part = (label: string, fields: Field[], open = false): Field => ({ type: "collapsible", label, admin: { initCollapsed: !open }, fields })
/** Nobody else can change these, so nobody else sees them in the form. */
const forOwner = { condition: (_: unknown, __: unknown, { user }: { user: unknown }) => isOwner(user) }
/** For a form with rows. See the component. */
export const unstick: Field = { name: "unstick", type: "ui", admin: { disableListColumn: true, components: { Field: "/components/unstick#Unstick" } } }
/** The sizes to look at a draft in, beside its form. */
export const sizes = [{ label: "Phone", name: "phone", width: 390, height: 780 }, { label: "Tablet", name: "tablet", width: 820, height: 1100 }, { label: "Computer", name: "computer", width: 1440, height: 900 }]
const WEEK: Record<(typeof DAYS)[number], string> = { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" }
const days: Field = { name: "days", type: "select", hasMany: true, required: true, options: choices(WEEK), admin: { description: "The shop knows only the public holidays in the server's file. Before any other, say in the notice above every page that nothing is delivered that day." } }
const time = (name: string, label: string, placeholder: string): Field => ({ name, label, type: "text", required: true, admin: { placeholder }, validate: fits(TIME, "A time such as 07:30") })
/** One thing the shop may show: a switch, and what goes with it only while it is on. */
const offer = (name: string, label: string, on: string, description: string, fields: Field[]): Field => ({ name, label, type: "group", fields: [
  { name: "on", label: on, type: "checkbox", defaultValue: false, admin: { description } },
  ...fields.map((f) => ({ ...f, admin: { ...("admin" in f ? f.admin : {}), condition: (_: unknown, group: { on?: boolean } | undefined) => Boolean(group?.on) } }) as Field)] })
const signals: Field[] = [
  offer("sold", "Sold", "Show how many were sold", "Counted from the orders customers make here, since counting began. Refunds and cancelled orders are not taken off yet. Nobody can type this number.", [
    { type: "row", fields: [{ name: "least", label: "Only from this many pieces", type: "number", min: 1, admin: { placeholder: "10" } }, { name: "days", label: "Over the last", type: "select", defaultValue: "30", options: SPANS.map((d) => ({ label: d === 365 ? "Year" : `${d} days`, value: String(d) })) }] }]),
  offer("viewing", "Looking now", "Show how many people look at a product now", "Counts the pages that are open at this moment, without knowing whose they are. Nobody can type this number.", [
    { name: "least", label: "Only from this many people", type: "number", min: 2, admin: { placeholder: "3" } }]),
  offer("customers", "Customers", "Show how many customers the business has served", "The shop can't count this. Take the number from your own customer records, such as ERPNext, and don't round it up: the shop rounds it down.", [
    { name: "count", label: "Customers in your records", type: "number", min: 1, max: 1_000_000_000, required: true }]),
  offer("sameDay", "Same-day delivery", "Offer delivery on the day of the order", "A promise to customers. It shows only in the country the goods leave from, and only for products that can be ordered.", [
    { name: "areas", label: "Where", type: "text", localized: true, required: true, maxLength: 120, admin: { placeholder: "Accra and Tema" } },
    { type: "row", fields: [time("before", "For orders before", "12:00"), days] },
    { name: "to", label: "The shop's page about it", type: "text", admin: { placeholder: "/pages/delivery" }, maxLength: 500, validate: target }]),
  { name: "area", label: "Where your own riders go", type: "text", localized: true, maxLength: 60, admin: { placeholder: "Greater Accra", description: "The product page then asks whether an order goes there or farther away, and shows what goes for each. Medusa's own answer comes first once it sends one." } },
  offer("google", "Reviews on Google", "Show the business's reviews on Google", "Copy the figures from your page on Google and keep them up to date: customers can open that page and compare.", [
    { name: "url", label: "Your page on Google", type: "text", required: true, validate: https },
    { type: "row", fields: [{ name: "rating", label: "Rating there", type: "number", min: 1, max: 5, admin: { step: 0.1, placeholder: "4.6" } }, { name: "count", label: "Number of reviews there", type: "number", min: 1 }] }]),
  { name: "marks", label: "Cards and wallets", type: "select", hasMany: true, options: MARKS.map((m) => ({ label: { visa: "Visa", mastercard: "Mastercard", mtn: "MTN MoMo", telecel: "Telecel Cash", airteltigo: "AirtelTigo Money" }[m], value: m })), admin: { description: "Shown as small marks. Tick only what your payment page really takes. None: the names of the ways to pay show instead." } },
  offer("place", "Store", "Show the store's address and opening times", "A day you leave out shows as closed. It shows only in the country the goods leave from.", [
    { name: "address", type: "text", required: true, maxLength: 300 },
    { name: "map", label: "Its address on a map site", type: "text", admin: { description: "Left empty, the link searches the map for the address above." }, validate: https },
    { name: "hours", label: "Opening times", type: "array", maxRows: 7, labels: { singular: "Time", plural: "Times" }, fields: [{ type: "row", fields: [days, time("from", "Opens", "07:00"), time("to", "Closes", "17:30")] }] }]),
  { name: "business", label: "Businesses may ask for trade prices", type: "checkbox", defaultValue: true, admin: { description: "Shows the invitation and its form once the shop's server knows where to send the requests and customers can sign in. Until then nothing shows." } },
]

/** A part of the form that takes a permission of its own. For everybody else it stays as it is, whatever they send. */
const by = (...areas: Area[]): { access: { update: FieldAccess } } => ({ access: { update: (args) => restoring(args) || may(args.req.user, args.id, areas.map((a) => `${a}.edit` as const)) } })
const owners = (group: { disableDuplicate?: true; name: string; label: false; fields: Field[] }): GroupField => ({ ...group, type: "group", access: { create: ownerField, update: ownerEdits } })

export const Shops: CollectionConfig = {
  slug: "shops",
  labels: { singular: "Shop", plural: "Shops" },
  admin: {
    useAsTitle: "called", listSearchableFields: ["called", "name", "key"], defaultColumns: ["called", "_status", "updatedAt", "key"], group: false, hideAPIURL: true,
    description: "Save a draft, look at it, then publish. Customers see what you publish within about 15 seconds. Prices, stock and products are not here: they come from ERPNext, the PIM and Medusa.",
    preview: (doc, { locale, req }) => shopLink(req, doc, locale),
    livePreview: { url: ({ data, locale, req }) => shopLink(req, data, locale?.code), breakpoints: sizes },
  },
  endpoints: [places, findProducts, linkProducts, closing, leaving, ...setupEndpoints, activitySheet, readiness, ...orderEndpoints, ...requestEndpoints, ...tradeEndpoints, ...wantEndpoints, ...partnerEndpoints, ...offerEndpoints, ...sellerEndpoints, spendingEndpoint, openingWork, deliveryWork],
  versions: { maxPerDoc: 0, drafts: true },
  // Never deleted: unpublish it. Its history and its pages stay.
  access: { create: ownerOnly, read: inShopsWith("id", READS), readVersions: inShopsWith("parent", READS), update: changeIn("id", "shop", "menus", "search"), delete: nobody },
  hooks: {
    beforeOperation: [noteDraft],
    beforeChange: [async ({ req, data, originalDoc, operation }) => {
      guardPublic(req, originalDoc?.id, data._status, "shop", "menus", "search")
      if (req.user && goesPublic(req, data._status) && data._status !== "published" && !may(req.user, originalDoc?.id, "shop.publish")) refuse("You may not take the whole shop back. Ask somebody who runs it.")
      // An old version brings back every part at once.
      if (req.user && req.context.isRestoringVersion && !covers(req.user, originalDoc?.id, ["shop.edit", "menus.edit", "search.edit"])) refuse("An old version changes the look, the menus and the search words at once, and you may not change them all.")
      await keepsApart(req, "shops", originalDoc?.id, data, originalDoc)
      await remember(req, originalDoc?.id)
      // Somebody who isn't the owner brings back an old look, never an old address or an old way to pay.
      const kept = originalDoc && req.context.isRestoringVersion && !isOwner(req.user) ? { address: originalDoc.address, selling: originalDoc.selling, connection: originalDoc.connection } : {}
      // For good once it was public, whoever asks.
      const seen = operation === "update" && originalDoc?.id && await wasPublic(req, originalDoc.id)
      req.context.firstTime = !seen
      const key = operation === "update" && originalDoc?.id && (req.context.isRestoringVersion || seen) ? originalDoc.key : data.key ?? originalDoc?.key
      const goesOut = !req.context.draftOnly || data._status === "published", had = operation === "update" ? originalDoc : undefined
      const typed = Object.fromEntries(Object.entries({ ...data.address, ...kept.address }).filter(([, v]) => v !== undefined))
      const address = withPlatformAddress({ ...had?.address, ...typed }, key, had?.key), now = typedHosts(address)
      if (goesOut) {
        // The tick is for what goes out now. Left on, it would also cover an address that somebody types next year.
        req.context.addressOurs = address.ours === true
        address.ours = false
        const was = (had ? req.context.wasAt ?? [] : []) as string[]
        req.context.wasAt = was
        // Links to the address a shop had keep working. With another path they wouldn't lead to the same page.
        const left = (address.publicPath ?? "") === ((req.context.wasPublic as { publicPath?: string } | undefined)?.publicPath ?? "") ? was.filter((h) => !now.includes(h)) : []
        const former = (address.former ?? []).filter((f) => !now.includes(f.host)), more = left.filter((h) => !former.some((f) => f.host === h))
        if (more.length || former.length !== (address.former ?? []).length) address.former = [...former, ...more.map((host) => ({ host }))]
        if (had) await rememberAddress(req, had.id, now)
      }
      // Which brand a shop belongs to is a fact of today. An old version never brings an old brand back.
      const brand = originalDoc && req.context.isRestoringVersion ? { brand: originalDoc.brand } : {}
      return { ...data, ...kept, ...brand, address, key, called: await calledNow(req, { ...data, key }, originalDoc), changedBy: req.user?.id ?? null }
    }],
    afterChange: [async ({ req, doc }) => { await reseal(req, doc); if (!req.context.draftOnly || doc._status === "published") await check(req, doc.id); await notePublic(req, doc, "shop", doc.id) }],
  },
  fields: [
    { type: "row", fields: [
      { ...by("shop"), name: "name", type: "text", required: true, hooks: { beforeDuplicate: [({ value }) => (value ? `${value} (copy)` : value)] }, admin: { width: "22%", description: "The name customers see." } },
      { ...by("shop"), name: "called", label: "Name for staff", type: "text", maxLength: 200, hooks: { beforeDuplicate: [() => null] }, admin: { width: "22%", description: "Only staff see it: in lists, choices and at the top of this form. Empty: the name customers see." } },
      { name: "key", label: "Short name", type: "text", required: true, unique: true, index: true, access: { update: untilPublic }, hooks: { beforeDuplicate: [freeName("shops", 40)] }, admin: { width: "22%", description: "Small letters, such as cetech. It can't be changed once the shop has been public." },
        validate: fits(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Small letters, numbers and single dashes") },
      { ...ownOnly, name: "brand", type: "relationship", relationTo: "brands", index: true, access: { create: ownerField, update: ownerEdits }, admin: { ...forOwner, width: "22%", description: "The company this shop belongs to. It counts as soon as you save, also as a draft. Suspending the brand closes its shops." } },
    ] },
    { name: "changedBy", type: "relationship", relationTo: "staff", access: { create: () => false, update: () => false }, admin: { hidden: true } },
    { name: "start", type: "ui", admin: { disableListColumn: true, condition: (_, __, { operation }) => operation === "create", components: { Field: { path: "/components/note#Note", clientProps: { say: "New here? Set up and publish, in the menu, leads you step by step. Much like a shop you have? Open that shop and choose Make a copy, under the three dots. You get its look and its home page as a draft, without its pictures, contact details, address, payments and connections." } } } } },
    unstick,
    { name: "ready", type: "ui", admin: { disableListColumn: true, condition: (_, __, { operation }) => operation === "update", components: { Field: "/components/ready#Ready" } } },
    { name: "jump", type: "ui", admin: { disableListColumn: true, components: { Field: "/components/jump#Jump" } } },
    { type: "tabs", tabs: [
      { label: "Look and contact", fields: [{ ...by("shop"), name: "look", label: false, type: "group", fields: [
        { name: "design", type: "select", defaultValue: "market", required: true, options: choices(DESIGNS), admin: { components: { Field: "/components/designs#Designs" }, description: "The layout and shapes of the whole shop. Your colours, fonts, logo and words work with every design, so you can change it at any time. Look at the draft before you publish." } },
        // One place for the settings of every design: which ones there are is the theme's business (src/themes/settings.ts), so a new setting needs no step in the database.
        { name: "themeSettings", label: "Settings of the design", type: "json", admin: { components: { Field: "/components/theme-settings#ThemeSettings" } },
          validate: (value, { siblingData }) => { const design = (siblingData as { design?: Design }).design, settings = design && themeSettings[design]; return (settings && wrongIn(settings, (value as Record<string, Record<string, string>> | null)?.[design])) || true } },
        { type: "row", fields: [colour("primary", "Main colour"), colour("accent", "Second colour"), colour("header", "Header colour")] },
        { name: "fonts", type: "select", defaultValue: "system", required: true, options: choices(FONTS) },
        { ...ownOnly, name: "tagline", label: "One line that says what the shop sells", type: "text", localized: true, maxLength: 160, admin: { description: "Under the shop's name on the home page." } },
        { name: "words", label: "What customers fill, and what they keep for later", type: "select", defaultValue: "basket", required: true, options: choices(WORDS), admin: { description: "English only." } },
        { type: "row", fields: [picture("logo", "Logo", "Shown 40 pixels high. A see-through background works best."), picture("icon", "App icon", "A square picture, at least 512 × 512. Used on a phone's home screen.")] },
        { ...ownOnly, name: "logoUrl", label: "Or the address of a logo on another site", type: "text", validate: https, admin: { condition: (_, look) => !look?.logo } },
        { type: "row", fields: [
          { ...ownOnly, name: "phone", type: "text", validate: fits(/^\+?[0-9 ()-]{6,20}$/, "A phone number, such as +233 20 000 0000") },
          { ...ownOnly, name: "whatsapp", label: "WhatsApp", type: "text", validate: fits(/^\d{8,15}$/, "Only digits, with the country's code, such as 233200000000") },
          { ...ownOnly, name: "email", type: "email" },
        ] },
        { ...ownOnly, name: "sameAs", label: "The brand's pages on other sites", type: "array", labels: { singular: "Page", plural: "Pages" }, admin: { components: named("Page"), description: "Facebook, YouTube and so on. Search engines use them to know the brand." }, fields: [{ name: "url", type: "text", required: true, validate: https }] },
        { type: "collapsible", label: "On a phone's home screen", admin: { initCollapsed: true }, fields: [
          { ...ownOnly, name: "appName", label: "Name under the icon", type: "text", maxLength: 30 },
          { ...ownOnly, name: "icons", type: "group", admin: { description: "Only when the app icon above is empty. Give both sizes, or neither. With neither, the shop draws letters on the main colour." }, fields: [
            { name: "small", label: "192 × 192", type: "text", validate: https }, { name: "large", label: "512 × 512", type: "text", validate: https }, { name: "maskable", label: "512 × 512 with space around it", type: "text", validate: https }] },
        ] },
      ] }] },
      { label: "Words and links", description: "Pages such as delivery or returns are under Pages, and articles under Articles, on the left.", fields: [{ ...by("shop", "menus"), name: "content", label: false, type: "group", fields: [
        { ...by("shop"), ...ownOnly, name: "notice", label: "Notice above every page", type: "text", localized: true, maxLength: 200 },
        { ...by("shop"), ...ownOnly, name: "noticeTo", label: "The notice goes to", type: "text", maxLength: 500, validate: target, admin: goes },
        links("menu", "Links in the menu, after the categories", "Not used once the shop has a menu of its own for the header or the menu that opens. Those are under Menus, on the left."), links("footer", "Links at the bottom of every page", "Not used once the shop has a menu of its own for the bottom of every page, under Menus."),
        { ...by("shop"), name: "home", label: "Home page", type: "blocks", maxRows: 20, labels: { singular: "Part", plural: "Parts" }, blocks: homeParts, admin: { description: "The parts under the shop's name, from top to bottom. Leave it empty for the usual page: categories, new products, a row for each category, and the newest articles once there are any." } },
        { ...by("shop"), name: "synonyms", label: "Words that mean the same, for the shop's search", type: "array", maxRows: 500, labels: { singular: "Group of words", plural: "Groups of words" }, admin: { components: named("Group"), description: "Whoever types one word of a group also finds products that are named by another, after those named as typed. Add the names your customers use, and leave out words that are only alike: pincers are not pliers. No groups: the shop server's own file decides." }, fields: [
          { name: "words", label: "Words, with a comma between them", type: "text", required: true, maxLength: 750, admin: { placeholder: "spanner, wrench" }, validate: (v: unknown, { required }: { required?: boolean }) => (!v ? (required ? "Please fill this in" : true) : (typeof v === "string" && v.length <= 750 && searchSettings.safeParse({ synonyms: [wordsIn(v)] }).success) || "Two to twelve words or short phrases, with commas between them, such as spanner, wrench") }] },
      ] }] },
      { label: "Trust and service", description: "What customers see beside a product. Each part is off until you switch it on. Reviews are under Countries and payment.", fields: [{ ...by("shop"), ...ownOnly, name: "signals", label: false, type: "group", fields: signals }] },
      { label: "Help", description: "The shop's help page: how to reach you, the questions your own pages answer, and a form. Customers find it at the bottom of every page, below each product and on the page of an order.", fields: [{ ...by("shop"), ...ownOnly, name: "support", label: false, type: "group", fields: [
        { name: "on", label: "The shop has a help page", type: "checkbox", defaultValue: false, admin: { description: "The form shows only when the shop has an email address under Look and contact, and the platform owner has connected its order emails. Somebody has to read what comes in every working day." } },
        { name: "answerHours", label: "We answer within, in hours", type: "number", min: 1, max: 168, admin: { condition: (_, x) => Boolean(x?.on), description: "Customers read this as a promise. Count nights and days off too: 24 is one day, 72 a long weekend. Empty: nothing is promised." }, validate: (v: unknown) => v === null || v === undefined || (Number.isInteger(v) && Number(v) >= 1 && Number(v) <= 168) || "A whole number from 1 to 168" },
        { name: "list", label: "Keep what customers write in this dashboard", type: "checkbox", defaultValue: false, admin: { condition: (_, x) => Boolean(x?.on), description: "Messages and requests to return then stand under Customers' questions, where you answer them. The shop's mailbox still gets a notice. They hold names and contacts, so say so on the shop's privacy page first. Unticked, they are only an email." } },
        { name: "wanted", label: "Customers can ask for what the shop doesn't have", type: "checkbox", defaultValue: false, validate: (v: unknown, { siblingData }: { siblingData?: { list?: boolean | null } }) => !v || Boolean(siblingData?.list) || "Tick “Keep what customers write in this dashboard” too: that is where the requests are kept", admin: { condition: (_, x) => Boolean(x?.on), description: "Goes together with the box above, where the requests are kept. A product that is sold out, another size or kind, or something you don't sell yet. The same wish of many people is one line under Asked for, with how many want it. When a sold-out product can be bought again, each of them hears it by email, once. It takes no money and keeps nothing aside." } },
      ] }] },
      { label: "Search engines", fields: [{ ...by("search"), ...ownOnly, name: "search", label: false, type: "group", fields: [
        { name: "advice", type: "ui", admin: { components: { Field: "/components/advice#ShopAdvice" } } },
        { name: "homeTitle", label: "Title of the home page", type: "text", localized: true, admin: { description: "{shop} and {country} are filled in." } },
        { name: "homeDescription", label: "Description of the home page", type: "textarea", localized: true },
        { name: "about", label: "About the business, in one or two true sentences", type: "textarea" },
        { name: "lists", label: "Categories, collections and brands", type: "array", maxRows: 2000, labels: { singular: "List", plural: "Lists" }, admin: { components: named("List"), description: "Your own words and picture for one list of products. What you leave empty is written from the products themselves." }, fields: [
          { type: "row", fields: [{ name: "kind", label: "Kind of list", type: "select", required: true, defaultValue: "category", options: choices(LISTS) },
            { name: "handle", label: "Name in its address", type: "text", required: true, maxLength: 200, admin: { placeholder: "hand-tools", components: { afterInput: ["/components/places#ListPlaces"] } }, validate: fits(/^[^\s/?#]+$/, "Only the last part of the address, such as hand-tools") }] },
          picture("picture", "Picture", "For its tile or circle in the shop. Empty: a picture of one of its products."),
          { name: "title", label: "Title in search results", type: "text", localized: true, maxLength: 120, admin: { description: "About 15 to 65 letters. {shop} and {country} are filled in." } },
          { name: "description", label: "Description in search results", type: "textarea", localized: true, maxLength: 300, admin: { description: "About 70 to 155 letters. {shop} and {country} are filled in." } },
          { name: "intro", label: "Introduction, above the products", type: "textarea", localized: true, maxLength: 1500 },
          { name: "hidden", label: "Keep out of search engines", type: "checkbox", defaultValue: false, admin: { description: "Customers can still open the page." } },
        ] },
        { name: "redirects", label: "Moved pages", type: "array", labels: { singular: "Moved page", plural: "Moved pages" }, admin: { components: named("Moved page"), description: "Sends visitors and search engines from an old address in the shop to the new one." }, fields: [{ type: "row", fields: [
          { name: "from", type: "text", required: true, validate: fits(/^\/[^\s?#]+$/, "Starts with /, such as /gh/en/old") }, { name: "to", type: "text", required: true, validate: fits(/^\/[^\s]+$/, "Starts with /, such as /gh/en/new") }] }] },
      ] }] },
      { label: "Address", admin: forOwner, description: "Only the platform owner can change this. While a shop has a main domain under Domains, customers see that one, and this address sends them there.", fields: [owners({ ...ownOnly, name: "address", label: false, fields: [
        { name: "publicOrigin", label: "Website customers see", type: "text", required: true, admin: { placeholder: "https://example.com" }, validate: fits(/^https?:\/\/[a-z0-9.-]+(:\d+)?$/, "Such as https://example.com, with nothing after it") },
        { name: "publicPath", label: "Path on that website", type: "text", admin: { placeholder: "/shop", description: "Empty when the shop has the whole website." }, validate: fits(/^(\/[a-z0-9-]+)+$/, "Such as /shop") },
        { ...hosts("Host names that bring visitors to this app"), minRows: 1, required: true } as Field,
        { ...hosts("Earlier host names, which send visitors on"), name: "former", admin: { components: named("Host name"), description: "Filled in by itself when the address changes." } } as Field,
        keyName("edgeKeyEnv", "Name of the key that the website in front sends"),
        { name: "ours", label: "I checked that this address is ours", type: "checkbox", defaultValue: false, admin: { description: "Needed once for an address that is new, not the platform's and not proven under Domains. It counts for one publish." } },
      ] })] },
      { label: "Countries and payment", admin: forOwner, description: "Only the platform owner can change this. A country under “may pay” takes real money.", fields: [owners({ name: "selling", label: false, fields: [
        part("Languages", [{ type: "row", fields: [{ name: "defaultLanguage", label: "First language", type: "select", required: true, defaultValue: "en", options: languages }, { name: "languages", type: "select", hasMany: true, required: true, defaultValue: ["en"], options: languages },
          { name: "catalogueLanguage", label: "Language of the product texts", type: "select", options: languages }] },
          { name: "countryLanguages", label: "Languages of one country", type: "array", labels: { singular: "Country", plural: "Countries" }, admin: { components: named("Country"), description: "Only for a country that should differ from the rest." }, fields: [{ type: "row", fields: [{ name: "country", type: "select", required: true, options: countries }, { name: "languages", type: "select", hasMany: true, required: true, options: languages }] }] },
        ], true),
        part("Countries", [
        { ...ownOnly, name: "checkoutCountries", label: "Countries that may pay", type: "select", hasMany: true, options: countries, admin: { description: "A country that goods are sent to from another one also needs a decision about import duty, which the platform owner puts in the server's own file. Until then nobody can pay there." } },
        { ...ownOnly, name: "indexedCountries", label: "Countries that search engines may list", type: "select", hasMany: true, options: countries },
        { name: "excludedCountries", label: "Countries with no shop", type: "select", hasMany: true, options: countries },
        { name: "priceCountry", label: "Elsewhere, show the prices of", type: "select", options: countries },
        { name: "shipsFrom", label: "Goods leave from", type: "select", options: countries, admin: { description: "In other countries, customers can order only products that the PIM says may be sent abroad." } },
        ], true),
        part("Ways to pay", [
        { ...ownOnly, name: "payments", label: "Ways to pay", type: "array", labels: { singular: "Way to pay", plural: "Ways to pay" }, admin: { components: named("Way to pay") }, fields: [
          { type: "row", fields: [{ name: "provider", label: "Provider in Medusa", type: "text", required: true }, { name: "label", label: "Name customers see, in each of the shop's languages", type: "text", localized: true,
            // Only in the languages this shop has: an English shop owes nobody French words.
            validate: (v: unknown, { data, req }: { data: unknown; req: { locale?: string | null } }) => Boolean(v) || !spokenIn((data as { selling?: object }).selling ?? {}).includes(req.locale ?? "en") || "Please fill this in" }] }, hosts("Sites of its payment page")] },
          { ...ownOnly, name: "ratesUrl", label: "Address of the exchange rates", type: "text", validate: https, admin: { description: "For the amount in a visitor's own money, which is only shown as a guide." } },
        ]),
        part("Paying for delivery", [{ name: "delivery", label: false, type: "group", admin: { description: "Medusa sets the prices and where each choice is offered. This can only leave choices out. Picking up is always offered." }, fields: [
          { type: "row", fields: [
            { name: "order", label: "With the order", type: "checkbox", defaultValue: true, admin: { description: "The agreed fee is part of the total. Switched off, customers outside the rider's regions can only pick up." },
              validate: (v: unknown, { siblingData }: { siblingData: { rider?: boolean | null } }) => Boolean(v || siblingData.rider) || "At least one way must stay on" },
            { name: "rider", label: "Paid to the rider", type: "checkbox", defaultValue: true, admin: { description: "Not in the total: the customer pays the rider on delivery." } }] },
          { name: "riderRegions", label: "Regions where the rider may be paid", type: "select", hasMany: true, options: regionsOf("gh"), admin: { condition: (_, own) => Boolean(own?.rider), description: "Empty: wherever Medusa offers it. Medusa offers it only in Greater Accra at first, so any other region chosen here must be switched on in Medusa too." } },
        ] }]),
        part("Reviews", [{ ...ownOnly, name: "reviews", label: "Customers may review what they bought", type: "checkbox", defaultValue: false, admin: { description: "Every review waits under Reviews until somebody here approves it. Switched off, nobody can write one and none show." } }], true),
        part("Counting visits", [{ ...ownOnly, name: "measure", label: "Count visits, baskets and orders", type: "checkbox", defaultValue: false, admin: { description: "Totals of each day, without cookies and without anything about a person. They show under From visits to orders. The shop's privacy page should say so." } }], true),
        part("Referral links", [{ ...ownOnly, name: "referrals", label: false, type: "group", fields: [
          { name: "on", label: "Follow the links of referral partners", type: "checkbox", defaultValue: false, admin: { description: "A visitor who comes with a partner's link gets a cookie with its code, and their orders carry it. The shop's page named privacy must say so first: without that page nothing is followed. The codes are made under Referral partners. Not ticked: the shop server's own file decides." } },
          { name: "days", label: "For how many days after the visit", type: "number", min: 1, max: 90, defaultValue: 30, validate: (v: unknown) => v === null || v === undefined || (Number.isInteger(v) && Number(v) >= 1 && Number(v) <= 90) || "A whole number from 1 to 90", admin: { condition: (_, own) => Boolean(own?.on), description: "The newest link counts." } },
        ] }]),
        part("Discount codes", [{ ...ownOnly, name: "discountCodes", label: "Customers may type a discount code", type: "checkbox", defaultValue: false, admin: { description: "Staff make the codes in Medusa. Give each promotion the rule Sales channel with this shop's channel, or it counts in every shop on that Medusa. Until Medusa's team says that their repair is live, make none with an end date or a limit: somebody who pays while it ends has paid and has no order. Not ticked: the shop server's own file decides." } }]),
        part("Baskets and orders again", [
          { ...ownOnly, name: "shareBasket", label: "Customers may send their basket to somebody", type: "checkbox", defaultValue: false, admin: { description: "The basket gets a link that puts the same products in another person's own basket, at that day's prices. Not ticked: the shop server's own file decides." } },
          { ...ownOnly, name: "buyAgain", label: "Customers may buy an order again", type: "checkbox", defaultValue: false, admin: { description: "The page of an order gets a button that puts its products in the basket, at today's prices. Not ticked: the shop server's own file decides." } },
          { ...ownOnly, name: "returnRequests", label: "Customers may ask to return something", type: "checkbox", defaultValue: false, admin: { description: "The page of an order gets a form that staff receive as an email. It promises nothing. It needs order emails that work, the shop's email address under Look and contact, and somebody who reads that mailbox every working day. Without the first two the form doesn't show. Not ticked: the shop server's own file decides." } },
          { ...ownOnly, name: "quoteRequests", label: "Customers may ask for a price for many", type: "checkbox", defaultValue: false, admin: { description: "The basket, the quick order and each product lead to a form that staff receive as an email, with the goods, today's prices and the stock. It promises nothing and orders nothing. It needs order emails that work, the shop's email address under Look and contact, somebody who reads that mailbox every working day and may quote prices, and a line about it on the privacy page. Without the first two the form doesn't show. Not ticked: the shop server's own file decides." } },
          { ...ownOnly, name: "buyerDetails", label: "Customers may name the business they buy for", type: "checkbox", defaultValue: false, admin: { description: "The checkout takes a business name and tax number for the invoice. Switch it on only once an order tried on staging shows them on its invoice in ERPNext: the page promises that. Not ticked: the shop server's own file decides." } },
        ]),
        part("Returns, for search engines", [{ ...ownOnly, name: "returns", label: false, type: "group", admin: { description: "A promise to customers. It must say the same as the shop's page about returns. Without countries, search engines are told nothing." }, fields: [
          { name: "countries", label: "Countries it holds for", type: "select", hasMany: true, options: countries },
          { type: "row", fields: [{ name: "days", label: "Days after delivery (0: nothing can be sent back)", type: "number", min: 0, max: 365 }, { name: "paidBy", label: "Who pays to send it back", type: "select", options: [{ label: "The shop", value: "shop" }, { label: "The customer", value: "customer" }] }] },
          { type: "row", fields: [{ name: "how", label: "How goods come back", type: "select", hasMany: true, options: [{ label: "Sent back", value: "mail" }, { label: "Brought to a store", value: "store" }] },
            { name: "page", label: "The shop's page about it", type: "text", maxLength: 60, admin: { placeholder: "returns" }, validate: fits(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Only the page's name, such as returns") }] },
        ] }]),
      ] })] },
      { label: "Connections", admin: forOwner, description: "Only the platform owner can change this. The shop's own keys go under Keys, on the left, and need no name here. Everything else here is the NAME of a setting on the shop's server, never a key.", fields: [owners({ ...ownOnly, name: "connection", label: false, fields: [
        part("Medusa", [{ type: "row", fields: [keyName("urlEnv", "Medusa's address"), keyName("publishableKeyEnv", "This shop's Medusa key"), keyName("customerKeyEnv", "Key that proves a customer to Medusa")] },
        note("Leave all three empty for a shop whose keys are under Keys. A name here is only for a key that stands on the shop's server."),
        { name: "salesChannelId", label: "Medusa sales channel", type: "text" }], true),
        part("Several businesses sell here", [{ name: "marketplace", label: "This shop is a marketplace", type: "checkbox", defaultValue: false, admin: { description: "The basket and orders then show whose each product is, with a delivery for each seller. A shop that its business opened as a marketplace has this already: leave it as it is there. For another shop, make it a marketplace in the back end first, and only where a payment can be divided, or one account gets everybody's money. Not ticked: the shop server's own file decides." } }]),
        part("Search engines", [{ name: "indexNowKey", label: "IndexNow number", type: "text", admin: { description: "Lets Bing and others hear at once about changed pages. Not a secret: the shop shows it at /indexnow.txt. Make up 32 letters and numbers." }, validate: fits(/^[a-zA-Z0-9-]{8,128}$/, "8 to 128 letters, numbers and dashes") }]),
        part("Product pictures", [{ name: "media", label: false, type: "group", fields: [hosts("Sites whose pictures may be resized", /^[a-z0-9.-]+$/), { name: "fieldPrefix", label: "How the Bridge's field names begin", type: "text", validate: fits(/^[a-z0-9]+$/, "Small letters and numbers") }, { name: "salesChannelId", label: "Sales channel for pictures", type: "text" }, { name: "offline", label: "Works without a connection", type: "checkbox", defaultValue: true }] }]),
        part("Customer sign-in with AccessLobby", [{ name: "signIn", label: false, type: "group", admin: { description: "Without the door and without a client number, customers order as guests." }, fields: [
          { name: "door", label: "Customers sign in at the platform's own door", type: "checkbox", defaultValue: false, admin: { description: "For a shop on any web address. Nothing else has to be filled in here, and what stands below then doesn't count. It works once the shop's server has the door's settings; until then the server refuses the shop and says so." } },
          { name: "clientId", label: "Client number", type: "text", validate: fits(/^[a-z0-9_-]{1,80}$/, "Small letters, numbers, dashes and underscores, 80 at most") }, { name: "issuer", type: "text", validate: https }, { name: "api", label: "API", type: "text", validate: site }, { name: "website", type: "text", validate: site },
          keyName("privateKeyEnv", "Private key"), { name: "organizations", label: "Business accounts", type: "checkbox", defaultValue: false }] }]),
        part("Newsletter", [{ name: "newsletter", label: false, type: "group", admin: { description: "Leave everything empty and the shop shows no sign-up. The addresses are kept in the list software, never here." }, fields: [
          { type: "row", fields: [keyName("urlEnv", "List software's address"), keyName("keyEnv", "The shops' key to it")] },
          { type: "row", fields: [{ name: "list", label: "Number of this shop's list", type: "number", min: 1 }, { name: "from", label: "Sender's address", type: "email" }, { name: "dailyLimit", label: "Confirming emails a day, at most", type: "number", min: 1, admin: { placeholder: "100" } }] }] }]),
        part("Order emails", [{ name: "orderEmails", label: false, type: "group", admin: { description: "Customers get real emails, so ask the owner first. Before you fill this in: the sender's address exists at the mail service with a password of its own, never the key of the whole mail account; its domain is ready for sending; and that password stands on the shop's server under the name below. Leave everything empty and the shop server's own file decides." }, fields: [
          { type: "row", fields: [{ name: "host", label: "Mail service", type: "text", admin: { placeholder: "smtp.example.com" }, validate: fits(/^[a-z0-9.-]+$/, "Only the host name, such as smtp.example.com") }, { name: "port", type: "number", min: 1, max: 65535, admin: { placeholder: "465" } }, { name: "from", label: "Sender's address", type: "email" }] },
          { type: "row", fields: [{ ...keyName("passwordEnv", "Password of that address"), admin: { placeholder: "ORDER_MAIL_PASSWORD" } } as Field, { ...keyName("noticeKeyEnv", "Key Medusa signs its notices with"), admin: { placeholder: "ORDER_NOTICE_KEY", description: "Without it, only customers who come back from paying get the email." } } as Field] }] }]),
        part("Visitor statistics", [{ name: "visitors", label: false, type: "group", admin: { description: "This records single visits, not only totals. So the shop's privacy page must say first what is recorded, why and for how long. Then add the shop as a website in Umami and copy its number here. Leave both empty and the shop server's own file decides." }, fields: [
          { type: "row", fields: [{ ...keyName("urlEnv", "Umami's address"), admin: { placeholder: "VISITS_URL" } } as Field, { name: "websiteId", label: "Number of this shop in Umami", type: "text", validate: fits(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/, "The website id from Umami, with small letters") }] }] }]),
      ] })] },
    ] },
  ],
}
