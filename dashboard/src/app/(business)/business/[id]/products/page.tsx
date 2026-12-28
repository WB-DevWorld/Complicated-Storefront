import config from "@payload-config"
import type { Metadata } from "next"
import { headers } from "next/headers"
import { notFound } from "next/navigation"
import { APIError, getPayload } from "payload"
import { atOf, personNow } from "../../../../../businesses"
import { SellingOffers } from "../../../../../components/selling-offers"
import { ownOf, ownOn } from "../../../../../selling-offers"
import { Box, reached, SignIn } from "../../parts"

export const metadata: Metadata = { title: "Products" }

/** The products that a store sells itself, for its own people (docs/architecture/OFFERS.md). */
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params, at = atOf(id), offer = String((await searchParams).offer ?? "")
  if (!ownOn() || !at || !("store" in at)) notFound()
  const now = await personNow(await headers()), person = now.person
  if (!person) return <SignIn state={now.state} to={`/business/${id}/products`} />
  return reached(async () => {
    // Somebody else's looks the same as one that doesn't exist. Whoever works there and may not see this reads so.
    const x = await ownOf(person, at).catch((error: unknown) => { if (error instanceof APIError && error.status === 404) notFound(); if (error instanceof APIError && error.status === 403) return error.message; throw error })
    if (typeof x === "string") return <section className="box"><h1>Products</h1><p>{x}</p><p><a href="/business">See where you work</a></p></section>
    return <><div className="head"><h1>Products of {x.name}</h1></div>
      {x.ours ? <Box title="They come from the PIM"><p>This store belongs to one of the platform owner’s own companies. Its products are made and changed in the PIM, and come here by themselves.</p></Box>
        : <SellingOffers payload={await getPayload({ config })} offer={offer} desk={{ api: `/business/${id}`, list: `/business/${id}/products?`, place: x.place, store: { key: x.shop, name: x.name }, writes: x.may.edit, own: { release: x.may.release } }} />}</>
  })
}
