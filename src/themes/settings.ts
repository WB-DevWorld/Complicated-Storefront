import { z } from "zod"
import type { Design } from "@/settings/brand"
import atlas from "./atlas/settings"
import bloom from "./bloom/settings"
import clay from "./clay/settings"
import folio from "./folio/settings"
import studio from "./studio/settings"
import volt from "./volt/settings"

/** A theme's own settings: one flat schema, every field with a default. The shop checks values with it, and the dashboard draws its form from it. */
export type Settings = z.ZodObject
/** What a setting may hold. Pictures and words in two languages have their own places in the shop's record. */
export type Value = string | number | boolean
/** What staff changed, by the setting's name. What they didn't touch isn't in it, and so follows the theme's own default. */
export type Changed = Record<string, Value>

/**
 * Each theme's settings, from src/themes/<name>/settings.ts. The dashboard reads this file without the
 * themes' pages, so a settings file loads nothing but zod and types.
 */
export const themeSettings: Partial<Record<Design, Settings>> = { atlas, bloom, volt, clay, folio, studio }

/** The theme's settings for one shop. A value that no longer fits, because the theme has changed since, gives way to the default and never closes the shop. */
export function valuesOf<S extends Settings>(settings: S, changed: Changed = {}): z.output<S> {
  return settings.parse(Object.fromEntries(Object.entries(changed).filter(([name, value]) => settings.shape[name]?.safeParse(value).success))) as z.output<S>
}
/** What is wrong with the values staff chose, in words for staff, or null. A setting that the theme no longer has is no mistake of theirs. */
export function wrongIn(settings: Settings, changed: Changed = {}): string | null {
  for (const field of formOf(settings)) {
    const value = changed[field.name], tried = value === undefined ? null : settings.shape[field.name]!.safeParse(value)
    if (tried?.error) return `${field.title}: ${fitting(field) ?? tried.error.issues[0]!.message}`
  }
  return null
}

function fitting(f: Field) {
  if (f.kind === "colour") return "a colour such as #1246AB"
  if (f.kind === "text" && f.most) return `at most ${f.most} letters`
  if (f.kind === "number" && f.least !== undefined && f.most !== undefined) return `a ${f.whole ? "whole number" : "number"} from ${f.least} to ${f.most}`
}

export type Field = { name: string; title: string; description?: string; group: string; standard: Value } & (
  | { kind: "switch" } | { kind: "colour" } | { kind: "text"; most?: number }
  | { kind: "number"; least?: number; most?: number; whole: boolean }
  | { kind: "choice"; options: { value: string; label: string }[] })
const COLOUR = /^#[0-9a-fA-F]{6}$/
/** A colour in a theme's settings. */
export const colour = (standard: string) => z.string().regex(COLOUR).default(standard)

/** The schema as a form: what each setting is called, where it stands and what fits in it. It throws for a field that staff could not fill in. */
export function formOf(settings: Settings): Field[] {
  const { properties = {} } = z.toJSONSchema(settings, { io: "input" })
  return Object.entries(properties).map(([name, p]) => {
    if (typeof p === "boolean" || p.default === undefined || !p.title) throw new Error(`The setting ${name} needs a default and a title`)
    const ui = (p.ui ?? {}) as { group?: string; options?: Record<string, string> }
    const base = { name, title: p.title, description: p.description, group: ui.group ?? "", standard: p.default as Value }
    if (p.type === "boolean") return { ...base, kind: "switch" }
    if (p.type === "number" || p.type === "integer") return { ...base, kind: "number", least: p.minimum, most: p.maximum, whole: p.type === "integer" }
    if (p.enum) return { ...base, kind: "choice", options: p.enum.map((value) => ({ value: String(value), label: ui.options?.[String(value)] ?? String(value) })) }
    if (p.type === "string") return p.pattern === COLOUR.source ? { ...base, kind: "colour" } : { ...base, kind: "text", most: p.maxLength }
    throw new Error(`The setting ${name} is of a kind the form can't show`)
  })
}
