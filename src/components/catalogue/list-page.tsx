import type { ReactNode } from "react"
import type { place } from "@/lib/page"
import { listOf } from "../designs/shared"

/**
 * What stands around a list of products. In some designs its name is in the bar above the products (listing.tsx),
 * and what is said about it comes after them, so that the products begin on the first screen of a phone.
 */
export function ListPage({ w, name, top, intro, below, about, children }: {
  w: ReturnType<typeof place>; name: string
  /** A design's own top in place of the plain name. It holds the page's h1. */ top?: ReactNode
  /** What staff wrote. */ intro?: ReactNode
  /** The categories below. */ below?: ReactNode
  /** Facts and links about the list. */ about?: ReactNode
  /** The list, with `heading` set to the same name. */ children: ReactNode
}) {
  const { titled, after } = listOf(w.shop.brand.design)
  return <>
    {!titled && <>{top ?? <h1>{name}</h1>}{intro}</>}
    {below}
    {!after && about}
    {children}
    {(titled || after) && <div className="said-after">{titled && intro}{after && about}</div>}
  </>
}
