import type { Metadata } from "next"
import { headers } from "next/headers"
import { notFound } from "next/navigation"
import { APIError } from "payload"
import { atOf, businessesOn, type Held, personNow, teamOf } from "../../../../businesses"
import { ChangeForm, InviteForm } from "../../../../components/business-actions"
import { calledOf, kindOf } from "../../../../components/business-names"
import { Button } from "../../../../components/request-actions"
import { wordOf } from "../../../../components/right-words"
import { dayOf } from "../../../../components/when"
import { Badge } from "../../../../components/work"
import { Box, reached, SignIn, Ways } from "../parts"

export const metadata: Metadata = { title: "Who works here" }
const over = (x: { lastDay: string | null }) => x.lastDay !== null && x.lastDay < new Date().toISOString().slice(0, 10)
const What = ({ x }: { x: { owner: boolean; rights: string[]; lastDay: string | null } }) => <p className="soft">{x.owner ? "Everything" : x.rights.map(wordOf).join(" · ")}{x.lastDay && `, until ${dayOf(x.lastDay)}`}</p>

/** Who works for one business, in one store or in one place as a seller. The same page for all three. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, at = atOf(id)
  if (!businessesOn() || !at) notFound()
  const now = await personNow(await headers()), person = now.person
  if (!person) return <SignIn state={now.state} to={`/business/${id}`} />
  return reached(async () => {
    // Somebody else's looks the same as one that doesn't exist. Whoever works there and may not decide reads so.
    const team = await teamOf(person, at).catch((error: unknown) => { if (error instanceof APIError && error.status === 404) notFound(); if (error instanceof APIError && error.status === 403) return error.message; throw error })
    if (typeof team === "string") return <section className="box"><h1>Who works here</h1><p>{team}</p><p><a href="/business">See where you work</a></p></section>
    const { names, give, people, above, invitations, inside, stopped, ours } = team, me = person.who.id, to = calledOf(names), mayChange = (p: Held) => !stopped && (give.owner || (!p.owner && p.rights.every((r) => give.rights.includes(r))))
    const said = (p: Held) => <>{p.name ?? "Somebody who hasn’t opened these pages yet"}{p.person === me && " (you)"}</>
    return <>
      <div className="head"><h1>{to}</h1></div><p className="soft">{kindOf(names)}</p>
      {!("business" in at) && <Ways id={id} may={(r) => give.owner || give.rights.includes(r)} />}
      {stopped && <Box title="This business is suspended or closed" tone="bad"><p>You can look at everything here and change nothing.</p></Box>}
      <Box title="Who works here">{people.length ? <ul className="plain people">{people.map((p) => <li key={p.person}><div className="person">
        <p><b>{said(p)}</b> {p.owner && <Badge tone="on">Owner</Badge>} {over(p) && <Badge tone="off">Ended</Badge>}</p><What x={p} />
        {mayChange(p) && <><details><summary>Change what {p.person === me ? "you" : "they"} may do</summary><ChangeForm id={id} person={p.person} give={give} now={p} /></details>
          <Button path="/business/take" body={{ id, person: p.person }} label={p.person === me ? "Stop working here" : "Remove"} ask={p.person === me ? "Give up what you may do here? Only a new invitation brings you back." : `Remove ${p.name ?? "this person"}? It counts at once.`} to={p.person === me ? "/business" : undefined} /></>}</div></li>)}</ul>
        : <p>Nobody has been given anything here.</p>}</Box>
      {above.length > 0 && <Box title={`Everybody of ${names.business} who reaches this too`}><ul className="plain">{above.map((p) => <li key={p.person}>{said(p)} <span className="soft">{p.owner ? "Owner" : "Some things"}{over(p) && ", ended"}</span></li>)}</ul><p className="soft">They are changed on the page of the whole business.</p></Box>}
      {!stopped && <Box title="Invite somebody"><InviteForm id={id} give={give} to={to} /></Box>}
      {invitations.length > 0 && <Box title="Links nobody has used yet"><ul className="plain people">{invitations.map((i) => <li key={i.id}><div className="person"><p><b>{i.note ?? "Without a note"}</b> <span className="soft">by {i.byName}, until {dayOf(i.expiresAt)}</span></p><What x={i} />{!stopped && <Button path="/business/withdraw" body={{ id, invitation: i.id }} label="Withdraw" />}</div></li>)}</ul></Box>}
      {ours !== null && <Box title="Whose company it is"><p>{ours ? "One of your own companies." : "An outside company."}</p><Button path="/business/ours" body={{ id, ours: !ours }} label={ours ? "It isn’t mine" : "It is one of my companies"} ask={ours ? `Say that ${names.business} isn’t one of your companies?` : `Say that ${names.business} is one of your own companies? Only shops of your companies can have customer accounts.`} /></Box>}
      {inside.length > 0 && <Box title="Only for one of them"><p>People can also work in just one store, or in one place where this business sells.</p><ul className="plain">{inside.map((x) => <li key={x.id}><a href={`/business/${x.id}`}>{x.name}</a> <span className="soft">{x.in ? `Seller in ${x.in}` : "Store"}</span></li>)}</ul></Box>}
      <p><a href="/business">Where you work</a></p></>
  })
}
