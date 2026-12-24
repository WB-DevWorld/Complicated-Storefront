import type { Metadata } from "next"
import { narrowMetadata } from "@/components/catalogue/list-metadata"
import { Listing } from "@/components/catalogue/listing"
import { readQuery } from "@/components/catalogue/query"
import { Trail } from "@/components/catalogue/trail"
import { type Params, type Search, where } from "@/lib/page"

type Props = { params: Params; searchParams: Search }
const read = async (s: Search) => ({ ...readQuery(await s), q: undefined })

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const w = await where(params)
  return narrowMetadata(w, "/products", w.t.allProducts, await read(searchParams))
}
export default async function AllProducts({ params, searchParams }: Props) {
  const w = await where(params)
  return <>
    <Trail label={w.t.youAreHere} steps={[{ name: w.t.home, href: w.path }, { name: w.t.allProducts }]} />
    <h1>{w.t.allProducts}</h1>
    <Listing w={w} here={`${w.path}/products`} query={await read(searchParams)} />
  </>
}
