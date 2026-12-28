import { headers } from "next/headers"
import { notFound, redirect } from "next/navigation"
import { mineOf, sellerNow, sellersOn } from "../../../sellers"
import { Badge } from "../../../components/work"
import { STATE, TONE } from "../../../components/seller-words"
import { reached, SignIn } from "./place"

export default async function Page() {
  if (!await sellersOn()) notFound()
  const now = await sellerNow(await headers())
  if (!now.person) return <SignIn state={now.state} to="/selling" />
  return reached(async () => {
    const mine = await mineOf(now.person!)
    if (mine.length === 1) redirect(`/selling/${mine[0]!.id}`)
    return <><h1>Where you sell</h1>{mine.length ? <section className="box"><ul className="plain">{mine.map((m) => <li key={m.id}><a href={`/selling/${m.id}`}>{m.storeName}</a> <span>{m.name ?? "No name yet"}</span> <Badge tone={TONE[m.state]}>{STATE[m.state]}</Badge></li>)}</ul></section>
      : <section className="box"><p>You don’t sell in any store yet. A store that wants you as a seller sends you a link. Open it, and sign in with this account.</p></section>}</>
  })
}
