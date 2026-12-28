import { headers } from "next/headers"
import { notFound, redirect } from "next/navigation"
import { atOf, businessesOn, hereOf, personNow } from "../../../../../businesses"
import { mineOf, sellerNow, sellersOn } from "../../../../../sellers"
import { Box, missing, reached, SignIn } from "../../parts"

/** From a place to its disputes, which stand on the seller's own page. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, at = atOf(id)
  if (!businessesOn() || !at || !("place" in at) || !await sellersOn()) notFound()
  const asks = await headers(), now = await personNow(asks), person = now.person, seller = (await sellerNow(asks)).person
  if (!person) return <SignIn state={now.state} to={`/business/${id}/disputes`} />
  return reached(async () => {
    if (!seller) return notFound()
    await hereOf(person, at).catch(missing)
    // Who sold here before and came back has more than one. The one that isn't over counts, or else the last.
    const mine = (await mineOf(seller)).filter((s) => s.place === id), its = mine.find((s) => s.state !== "closed") ?? mine.at(-1)
    if (its) redirect(`/selling/${its.id}?see=disputes`)
    return <Box title="Disputes"><p>There are none here: the store sells this itself.</p></Box>
  })
}
