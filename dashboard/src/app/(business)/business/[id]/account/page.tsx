import type { Metadata } from "next"
import { headers } from "next/headers"
import { notFound } from "next/navigation"
import { APIError } from "payload"
import { atOf, hereOf, personNow } from "../../../../../businesses"
import { ACCOUNT, Confirm, nameOf } from "../../../../../components/accounts"
import { NewAccount } from "../../../../../components/opening-actions"
import { Button } from "../../../../../components/request-actions"
import { dayOf } from "../../../../../components/when"
import { Badge, Facts } from "../../../../../components/work"
import { accountsOn, banksFor, justProven, ownsPlatform, receivesAt } from "../../../../../receiving"
import { Box, missing, reached, SignIn } from "../../parts"

export const metadata: Metadata = { title: "Where your money goes" }
/** The day stands in the history as the back end wrote it. */
const read = (what: string) => what.replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, (at) => dayOf(at))

/** Where the money of one seller goes, for those who may see or change it, and for the platform's owner. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, at = atOf(id), here = `/business/${id}/account`
  if (!accountsOn() || !at || !("place" in at)) notFound()
  const session = await personNow(await headers()), person = session.person
  if (!person) return <SignIn state={session.state} to={here} />
  return reached(async () => {
    // Somebody else's looks the same as one that doesn't exist. Whoever works there and may not see this reads so.
    const x = await receivesAt(person, id).catch((error: unknown) => { if (error instanceof APIError && error.status === 403) return error.message; return missing(error) })
    if (typeof x === "string") return <section className="box"><h1>Where the money goes</h1><p>{x}</p><p><a href="/business">See where you work</a></p></section>
    const { names, may, stopped } = await hereOf(person, at), path = `/receiving/${id}`, ours = ownsPlatform(person), changes = may.includes("account.change") && !stopped, fresh = justProven(person.who), { now, next, accounts, currency } = x
    if (x.own) return <Box title="Where the money goes"><p>The store sells here itself. Its account stands under <a href="/admin/money">Money and plan</a>.</p></Box>
    const banks = changes && fresh && currency ? await banksFor(person, currency) : []
    return <><div className="head"><h1>Where your money goes</h1></div><p className="soft">{names.place}, in {names.store}</p>
      {stopped && <Box title="This is suspended or closed" tone="bad"><p>You can look at everything here. Only taking back a change is still possible.</p></Box>}
      {next && <Box title={`From ${dayOf(next.from)} your money goes to another account`} tone="part"><p>Then it goes to {next.account ? nameOf(next.account) : "another account"}{next.account?.nameThere && <>, in the name of <b>{next.account.nameThere}</b></>}. Until then it goes to the account you have now.</p>
        <p>It waits, so that you notice when somebody else did this. Wasn’t it you? Take it back, and tell the store.</p>{may.includes("account.change") && <Button first path={path} body={{ do: "take-back" }} label="Take it back" />}</Box>}
      <Box title="Your account now" tone={now?.status === "usable" ? undefined : "part"}>{now ? <><Facts list={[["Account", nameOf(now)], ["Name on it", now.nameThere], ["State", <Badge key="s" tone={ACCOUNT[now.status][1]}>{ACCOUNT[now.status][0]}</Badge>]]} />
        {now.test && <p role="note" className="soft">Made for trying: no real money goes there.</p>}
        {now.status !== "usable" && <p>{now.status === "look" ? "The name on it is another than your business’s, so the platform looks at it first. Nobody can pay for your goods until then." : "Nothing can be sent there any more, so nobody can pay for your goods. Choose or add another account."}</p>}</>
        : <p>There is none yet. <b>Nobody can pay for your goods until you say where your money goes.</b></p>}</Box>
      {accounts.some((a) => ours || a.id !== now?.id) && <Box title="All accounts of your business"><ul className="plain people">{accounts.map((a) => <li key={a.id}><div className="person"><p><b>{nameOf(a)}</b> <Badge tone={ACCOUNT[a.status][1]}>{ACCOUNT[a.status][0]}</Badge></p><p className="soft">{a.nameThere ?? "–"}{a.id === now?.id && " · used now"}</p>
        {changes && fresh && !next && a.id !== now?.id && a.status !== "stopped" && <Button path={path} body={{ do: "choose", account: a.id }} label="Use this one" ask={now ? "Your money goes there in a few days, and until then to the account you have now. Go on?" : undefined} />}
        {ours && a.status !== "usable" && <Button path={path} body={{ do: "allow", account: a.id }} label="Allow" ask={`Did you check that “${a.nameThere}” belongs to ${names.business}?`} />}{ours && a.status !== "stopped" && <Button path={path} body={{ do: "stop", account: a.id }} label="Stop" ask="Nobody can pay for this seller’s goods with this account from now on. Stop it?" />}</div></li>)}</ul></Box>}
      {changes && <Box title={now ? "Change it" : "Add your account"}>
        {!fresh ? <Confirm to={here} /> : !currency ? <p>The payment service doesn’t pay out in this store’s country yet, so no account can be added. Ask the store.</p>
          : banks.length ? <><p>It can be a bank account or a Mobile Money wallet that takes {currency}. You see the name on it before it is added.</p>{now && <p className="soft">An account that you add here is not used before you choose it. Then it takes a few days until it counts.</p>}<NewAccount path={path} currency={currency} banks={banks} /></>
            : <p>The list of banks can’t be read now. Try again later.</p>}</Box>}
      {x.history.length > 0 && <Box title="What happened here"><ul className="plain">{x.history.map((h, i) => <li key={i}><span>{read(h.what)}</span><span className="soft">{h.who === person.who.id ? "you" : "somebody else"}, {dayOf(h.at)}</span></li>)}</ul></Box>}
      <p><a href={`/business/${id}`}>Back</a></p></>
  })
}
