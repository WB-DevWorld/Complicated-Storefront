import type { CollectionConfig } from "payload"
import { MENU_PLACES, MENU_SCREENS } from "@/settings/menus"
import { refuse } from "./access"
import { freeName } from "./copies"
import { faults, readItems } from "./menu-items"
import { changedBy, ofShop, seen, shopField } from "./pages"

const own = ofShop("menus", "menus"), options = (names: Record<string, string>) => Object.entries(names).map(([value, label]) => ({ label, value }))
const at = (...places: string[]) => ({ condition: (data: Record<string, unknown>) => places.includes(data?.place as string) })

/** The menus of a shop: src/settings/menus.ts in the shop says what each may hold, and docs/architecture/PUBLISHED-SETTINGS.md where it stands. */
export const Menus: CollectionConfig = {
  slug: "menus",
  labels: { singular: "Menu", plural: "Menus" },
  ...own,
  hooks: { ...own.hooks, beforeChange: [...own.hooks.beforeChange, ({ data, originalDoc }) => {
    // Payload checks no field of a draft. What isn't a menu at all is never kept, whoever sends it.
    const place = data.place ?? originalDoc?.place ?? "header", screens = data.screens ?? originalDoc?.screens ?? "all"
    if (!Object.hasOwn(MENU_PLACES, place) || !Object.hasOwn(MENU_SCREENS, screens)) refuse("Choose where the menu stands from the list", 400)
    const items = readItems(data.items ?? originalDoc?.items)
    if (typeof items === "string") refuse(`Not saved. ${items}.`, 400)
    if (data._status === "published") { const all = faults(items); if (all.length) refuse(`Not published. ${all.slice(0, 5).join(". ")}.`, 400) }
    return { ...data, place, screens, items }
  }] },
  admin: { ...seen("menus"), useAsTitle: "name", defaultColumns: ["name", "place", "screens", "shop", "_status", "updatedAt"], listSearchableFields: ["name"], group: false, hideAPIURL: true, description: "Each shop has its own menus. A place without one shows the shop's categories and the links under Words and links, as before." },
  fields: [
    { name: "name", label: "Name, only for staff", type: "text", required: true, maxLength: 60, admin: { placeholder: "Main menu" }, hooks: { beforeDuplicate: [freeName("menus", 60)] } },
    { type: "row", fields: [
      { name: "place", label: "Where it stands", type: "select", required: true, defaultValue: "header", options: options(MENU_PLACES), admin: { isClearable: false, description: "The header's links also stand in the menu that opens, because a phone has no other room for them." } },
      { name: "screens", label: "For", type: "select", required: true, defaultValue: "all", options: options(MENU_SCREENS), admin: { isClearable: false, description: "A menu for one kind of screen comes before one for both." } },
    ] },
    { type: "row", fields: [
      { name: "title", label: "Words above it", type: "text", localized: true, maxLength: 60, admin: at("footer", "beside", "top") },
      { name: "order", label: "Column, from the left", type: "number", min: 1, max: 4, defaultValue: 1, admin: { ...at("footer"), description: "Once one of these menus is public, all links at the bottom come from them, on every screen." } },
    ] },
    { name: "items", label: "Links", type: "json", required: true, admin: { components: { Field: "/components/menu-tree#MenuTree" } }, validate: (value) => { const items = readItems(value), first = typeof items === "string" ? items : faults(items)[0]; return first ? `${first}.` : true } },
    shopField, changedBy,
  ],
}
