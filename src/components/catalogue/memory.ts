"use client"
/** What this browser remembers about products, by Medusa's id, newest first. It stays on the device, and the shop only sees the ids it is asked to draw. */
export type Memory = "seen"
const MOST: Record<Memory, number> = { seen: 13 }
const key = (shop: string, m: Memory) => `sf_${shop}_${m}`

export function remembered(shop: string, m: Memory): string[] {
  try { const v: unknown = JSON.parse(localStorage.getItem(key(shop, m)) ?? "[]"); return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [] } catch { return [] }
}
export function rememberAll(shop: string, m: Memory, list: string[]) {
  try { localStorage.setItem(key(shop, m), JSON.stringify(list.slice(0, MOST[m]))) } catch { /* A private window may refuse. The shop works without it. */ }
}
