import Link from "next/link"
import type { place } from "@/lib/page"
import type { Branch } from "./catalogue/tree"

const KINDS = 6

/** Where to go from an address that doesn't exist. It is on every page and only seen with not-found.tsx, which knows neither the shop nor the country (styles/catalogue.css). */
export function WaysOn({ w: { path, t }, categories }: { w: ReturnType<typeof place>; categories: Branch[] }) {
  return <p className="row ways-on">
    <Link className="button" href={`${path}/products`} prefetch={false}>{t.allProducts}</Link>
    {categories.slice(0, KINDS).map((c) => <Link key={c.id} className="button quiet" href={`${path}/categories/${encodeURIComponent(c.handle)}`} prefetch={false}>{c.name}</Link>)}
    <Link className="button quiet" href={path} prefetch={false}>{t.home}</Link>
  </p>
}
