import Link from "next/link"
import type { place } from "@/lib/page"
import { soldLine } from "@/lib/seller"

/** Who sells it. In a shop with several sellers it leads to the page about that one. */
export function SoldBy({ w, seller, page }: { w: Pick<ReturnType<typeof place>, "shop" | "t">; seller: string; page?: string }) {
  const line = soldLine(w, [seller])
  return page ? <Link href={page} prefetch={false}>{line}</Link> : line
}
