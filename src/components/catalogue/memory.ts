"use client"
import { useSyncExternalStore } from "react"

/**
 * What this browser remembers about products, by Medusa's id, newest first. It stays on the device, and
 * the shop only sees the ids it is asked to draw.
 */
export type Memory = "seen" | "saved" | "compare"
export const MOST: Record<Memory, number> = { seen: 13, saved: 60, compare: 4 }
const CHANGED = "remembered"
const key = (shop: string, m: Memory) => `sf_${shop}_${m}`
const raw = (shop: string, m: Memory) => { try { return localStorage.getItem(key(shop, m)) ?? "[]" } catch { return "[]" } }

export function remembered(shop: string, m: Memory, text = raw(shop, m)): string[] {
  try { const v: unknown = JSON.parse(text); return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [] } catch { return [] }
}
export function rememberAll(shop: string, m: Memory, list: string[]) {
  try { localStorage.setItem(key(shop, m), JSON.stringify(list.slice(0, MOST[m]))) } catch { /* A private window may refuse. The shop works without it. */ }
  dispatchEvent(new Event(CHANGED))
}
/** Puts a product on a list or takes it off. Says whether it is on it now. The oldest makes room on a full list. */
export function toggle(shop: string, m: Memory, id: string) {
  const list = remembered(shop, m), had = list.includes(id)
  rememberAll(shop, m, had ? list.filter((x) => x !== id) : [id, ...list])
  return remembered(shop, m).includes(id)
}
const listen = (tell: () => void) => { addEventListener(CHANGED, tell); addEventListener("storage", tell); return () => { removeEventListener(CHANGED, tell); removeEventListener("storage", tell) } }
/** The list as it is now, in every tab. Null while the page is still the server's. */
export function useRemembered(shop: string, m: Memory): string[] | null {
  const text = useSyncExternalStore(listen, () => raw(shop, m), () => null)
  return text === null ? null : remembered(shop, m, text)
}
