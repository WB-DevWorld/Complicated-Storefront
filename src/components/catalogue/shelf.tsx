import Link from "next/link"
import { type ReactNode, Suspense } from "react"
import type { Row } from "@/commerce/home"
import { Pending } from "../pending"
import { Products, type Selling, WaitingRail } from "./product-card"

export type TitleProps = { id?: string; children: string }
export const Title = ({ id, children }: TitleProps) => <h2 id={id}>{children}</h2>
/** One row of products. It comes after the rest of the page, and not at all with fewer than two. */
type ShelfProps = { row: Row; selling: Selling; /** The design's own heading. */ Heading?: (p: TitleProps) => ReactNode }
export function Shelf({ Heading = Title, ...props }: ShelfProps) {
  return <Suspense fallback={<section className="section"><header><Heading>{props.row.name}</Heading></header><WaitingRail /></section>}><Filled {...props} Heading={Heading} /></Suspense>
}
async function Filled({ row: { name, href, products }, selling, Heading }: Required<ShelfProps>) {
  const list = await products()
  return list.length < 2 ? null : <section className="section" aria-label={name}>
    <header><Heading>{name}</Heading><Link href={href} prefetch={false}>{selling.w.t.seeAll}<span className="unseen">: {name}</span><Pending /></Link></header>
    <Products list={list} rail {...selling} />
  </section>
}
