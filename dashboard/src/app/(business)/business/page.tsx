import { headers } from "next/headers"
import { notFound } from "next/navigation"
import { businessesFor, businessesOn, type Held, idIn, mineOf, type Now, personNow } from "../../../businesses"
import { calledOf, kindOf } from "../../../components/business-names"
import { Button } from "../../../components/request-actions"
import { wordOf } from "../../../components/right-words"
import { dayOf } from "../../../components/when"
import { Badge } from "../../../components/work"
import { goodsOn } from "../../../goods"
import { moneyOn } from "../../../money"
import { Box, reached, SignIn } from "./parts"

const decides = (x: Held) => x.owner || x.rights.includes(x.place ? "seller.people" : "store.people")
/** Where somebody works, and for the platform's own people every business. */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!businessesOn()) notFound()
  const now = await personNow(await headers()), { find, page } = await searchParams
  if (!now.person) return <SignIn state={now.state} to="/business" />
  return reached(async () => {
    const { platform, held } = await mineOf(now.person!)
    return <><h1>Where you work</h1>
      {held.length ? <Box title="Yours"><ul className="plain people">{held.map((x) => <li key={idIn(x)}><div className="person">
        <p><b>{decides(x) ? <a href={`/business/${idIn(x)}`}>{calledOf(x.names)}</a> : calledOf(x.names)}</b> <span className="soft">{kindOf(x.names)}</span></p>
        {x.owner ? <p>You are an owner and may do everything there.</p> : <><p>You may:</p><ul>{x.rights.map((r) => <li key={r}>{wordOf(r)}</li>)}</ul></>}{x.lastDay && <p>Until {dayOf(x.lastDay)}.</p>}
        {moneyOn() && (x.store || x.place) && (x.owner || x.rights.includes("money.see")) && <p><a href={`/business/${idIn(x)}/money`}>Money</a></p>}
        {goodsOn() && (x.store || x.place) && (x.owner || x.rights.includes("reports.see")) && <p><a href={`/business/${idIn(x)}/sells`}>What sells</a></p>}
        <Button path="/business/take" body={{ id: idIn(x), person: "me" }} label="Stop working here" ask={`Give up what you may do for ${calledOf(x.names)}? Only a new invitation brings you back.`} /></div></li>)}</ul></Box>
        : !platform && <section className="box"><p>You don’t work for any business here yet. Whoever runs one can send you a link. Open it, and sign in with this account.</p></section>}
      {platform && <Every person={now.person!} find={typeof find === "string" ? find.trim().slice(0, 100) : ""} page={Math.min(10_000, Math.max(1, Math.trunc(Number(page)) || 1))} />}</>
  })
}

async function Every({ person, find, page }: { person: Now; find: string; page: number }) {
  const { businesses, more } = await businessesFor(person, find, page), to = (p: number) => `/business?${new URLSearchParams({ ...(find ? { find } : {}), page: String(p) })}`
  return <Box title="Every business on the platform">{moneyOn() && <p><a href="/business/compared">Compared with Paystack</a></p>}<form className="find" action="/business"><label>Name of a business or a store <input type="search" name="find" defaultValue={find} maxLength={100} /></label><button className="btn btn--style-secondary">Find</button></form>
    {businesses.length ? <ul className="plain">{businesses.map((b) => <li key={b.id}><a href={`/business/${b.id}`}>{b.name}</a>{b.status !== "active" && <Badge tone="bad">{b.status === "suspended" ? "Suspended" : "Closed"}</Badge>}{!b.owners && <Badge tone="part">No owner yet</Badge>}{b.stores.length > 0 && <span className="soft">{b.stores.length === 1 ? "Store" : "Stores"}: {b.stores.map((s) => s.name).join(", ")}</span>}</li>)}</ul> : <p>{find ? "No business or store has this in its name." : "There is none yet. They come from the brands and shops of the dashboard."}</p>}
    {(page > 1 || more) && <p className="people-do">{page > 1 && <a href={to(page - 1)}>Before</a>}{more && <a href={to(page + 1)}>More</a>}</p>}</Box>
}
