import type { Metadata } from "next"
import { publicBase } from "@/lib/config"
import type { place } from "@/lib/page"
import { versions } from "@/seo/metadata"
import { isNarrowed, type Query } from "./query"

/** A list's own address without filters or sorting. Only its pages can be listed by search engines. */
export function narrowMetadata(w: ReturnType<typeof place>, tail: string, title: string, query: Query, description?: string | null): Metadata {
  if (query.q !== undefined || query.sort || isNarrowed(query)) return { title, robots: { index: false, follow: true } }
  const page = query.page > 1 ? `?page=${query.page}` : ""
  const open = w.shop.seo.indexedCountries.includes(w.country)
  return {
    title: page ? `${title}, ${w.t.page} ${query.page}` : title, description: description?.slice(0, 160) || undefined,
    alternates: { canonical: w.url + tail + page, ...(open && !page ? { languages: { "x-default": publicBase(w.shop), ...versions(w.shop, tail) } } : {}) },
  }
}
