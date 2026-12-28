import type { Dispute, Letter, OwnRatings, Rating, Told } from "../sellers"
import { Back, price } from "./orders"
import { Button } from "./request-actions"
import { AddPicture, Amount, Refuse, Say } from "./seller-actions"
import { ABOUT, LETTER_STATE, letterOf, QUARREL_TONE, quarrelOf, saidOf, SIDE, whyRefused } from "./seller-words"
import { dayOf, timeOf } from "./when"
import { Badge, Card, Facts, Table } from "./work"

/** What customers and sellers don't agree about, and what buyers say: for staff, and for those who sell. */
export const digitsOf = (currency: string) => new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2
const cost = (amount: number | null, currency: string) => price(amount === null ? null : amount / 10 ** digitsOf(currency), currency)
const orderOf = (d: Dispute) => (d.order_number === null ? d.order_id : String(d.order_number))
const until = (d: Dispute) => (d.state === "answering" ? (d.answer_by ? `Until ${dayOf(d.answer_by)}` : "The seller is being told") : d.state === "decided" ? (d.due_at ? `Carried out on ${dayOf(d.due_at)}` : "Both are being told") : d.ended_at ? dayOf(d.ended_at) : "Now")

export function Disputes({ list, link, seller }: { list: Dispute[]; link: (id: string) => string; /** Staff see whose it is. */ seller?: boolean }) {
  if (!list.length) return <p className="work-none">There are none.</p>
  // Those who sell read it on a page of their own, which has no tables.
  if (!seller) return <ul className="plain">{list.map((d) => <li key={d.id}><a href={link(d.id)}>{d.number}: {ABOUT[d.about]}</a> <Badge tone={QUARREL_TONE[d.state]}>{quarrelOf(d)}</Badge> <span className="soft">Order {orderOf(d)}, asked back {cost(d.asked, d.currency)}. {until(d)}</span></li>)}</ul>
  return <Table columns={[{ name: "Dispute" }, { name: "Seller" }, { name: "Order", label: true }, { name: "Asked back", num: true }, { name: "When", label: true }, { name: "State" }]} rows={list.map((d) => ({ key: d.id, cells: [
    <a key="a" href={link(d.id)}>{d.number}: {ABOUT[d.about]}</a>, d.seller_name ?? "–", orderOf(d), cost(d.asked, d.currency), until(d), <Badge key="s" tone={QUARREL_TONE[d.state]}>{quarrelOf(d)}</Badge>] }))} />
}

/** A person has to look after these. */
const NOT_SENT = ["nowhere", "failed", "unsure"]
/** Once a dispute is over, only what tells its end is still worth sending. */
const LAST = ["accepted", "withdrew", "final", "over"]
const Talk = ({ d }: { d: Told }) => <ul className="told">{d.steps.map((s, i) => <li key={i}><span><b>{s.who ?? SIDE[s.side]}</b> {s.who && s.side !== "seller" && <span className="soft">({SIDE[s.side]}) </span>}{saidOf(s.what)}{s.amount !== null && ` ${cost(s.amount, d.currency)}`}{s.words && <>: “{s.words}”</>}</span><time dateTime={s.at}>{timeOf(s.at)} UTC</time></li>)}</ul>
/** Whoever sees the dispute sees these, and nobody else. A click opens one in its full size. */
const Pictures = ({ d, at, drop }: { d: Told; at: string; drop: (p: Told["pictures"][number]) => React.ReactNode }) => d.pictures.length > 0 && <ul className="offer-pictures plain dispute-pictures">{d.pictures.map((p, i) => <li key={p.id}><a href={`${at}/${p.id}`} target="_blank" rel="noreferrer"><img src={`${at}/${p.id}`} alt={`Picture ${i + 1}, from the ${p.side}`} loading="lazy" /></a><small>{p.side === "customer" ? "From the customer" : "From the seller"}</small>{drop(p)}</li>)}</ul>
const About = ({ d }: { d: Told }) => <Facts list={[["What is wrong", ABOUT[d.about]], ["Order", orderOf(d)], ["Asked back", cost(d.asked, d.currency)], ["Offered by the seller", d.offered !== null && d.state !== "over" ? cost(d.offered, d.currency) : null], ["Decided", d.outcome === "withdrawn" || d.amount === null ? null : cost(d.amount, d.currency)], ["By", d.decided_by && SIDE[d.decided_by]], ["Paid back", d.paid_back === null ? null : cost(d.paid_back, d.currency)], ["Carried out", d.due_at && dayOf(d.due_at)]]} />
const Head = ({ d }: { d: Told }) => <header className="work-head"><h2>Dispute {d.number}</h2><Badge tone={QUARREL_TONE[d.state]}>{quarrelOf(d)}</Badge></header>

export function DisputeOf({ d, path, back, boss }: { d: Told & { judgedBy: "store" | "platform"; letters: Letter[] }; path: string; back: string; boss: boolean }) {
  const may = boss ? ["judging", "decided", "appealed"].includes(d.state) : d.state === "judging" && d.judgedBy === "store", digits = digitsOf(d.currency)
  return <><Back to={back}>All disputes</Back><Head d={d} />
    <div className="split split--act"><div className="split__main"><Card title="What was said" icon="history"><Talk d={d} /></Card>
      {d.pictures.length > 0 && <Card title="Pictures" icon="pictures"><p>Only the customer, the seller’s people and whoever judges disputes here see these. They are deleted 90 days after the dispute is over. Delete one earlier only when nobody may keep it, for example because it shows a card number.</p><Pictures d={d} at={`/api${path.replace(/sellers$/, "disputes")}/${d.id}/pictures`} drop={(p) => <Button path={`${path}/picture-drop`} body={{ id: d.id, picture: p.id }} label="Delete" ask="Delete this picture? It can’t be brought back, and both of them read that it was taken away." />} /></Card>}</div><div className="split__side">
      {d.state !== "over" && <Card title="Decide" icon="setup">
        {may ? <><p>{boss ? "What the platform decides is the end of it, and is carried out at once." : "Both can ask the platform to look again. Without that it is carried out by itself."}</p>
          <Amount path={`${path}/judge`} body={{ id: d.id }} most={d.asked} digits={digits} currency={d.currency} name="The customer gets back" why="Why? Both of them read it." words="reason" label="Decide" ask="Decide that the customer gets % back?" needed /></>
          : <p>{d.state === "answering" ? `${d.answer_by ? `The seller has until ${dayOf(d.answer_by)} to answer.` : "The seller’s days to answer begin once our email to them was sent."} You can decide after that, or once they have answered.` : d.state === "decided" ? "It was decided. Until it is carried out, both can ask the platform to look again." : "The platform decides this."}</p>}
        <Say path={`${path}/say`} body={{ id: d.id }} name="Ask or tell both of them something" label="Send" /></Card>}
      {d.letters.length > 0 && <Card title="Emails" icon="history"><ul className="told">{d.letters.map((l) => <li key={l.key}><span>{letterOf(l)}. <b>{LETTER_STATE[l.state]}</b>
        {NOT_SENT.includes(l.state) && (d.state !== "over" || LAST.includes(l.what)) && <span className="people-do"><Button path={`${path}/letter`} body={{ id: d.id, key: l.key, do: "again" }} label="Send it again" /><Button path={`${path}/letter`} body={{ id: d.id, key: l.key, do: "told" }} label="I have told them" ask="Have you told them in another way? Their days to act may begin now." /></span>}</span><time dateTime={l.at}>{timeOf(l.at)} UTC</time></li>)}</ul></Card>}
      <Card title="About it" icon="sellers"><About d={d} /></Card></div></div></>
}

export function MyDispute({ id, d, pays }: { id: string; d: Told; /** May give money back. */ pays: boolean }) {
  const path = "/selling/answer", body = { id, dispute: d.id }, open = d.state === "answering" || d.state === "judging", asked = cost(d.asked, d.currency)
  return <><Back to="?see=disputes">All disputes</Back><section className="box"><Head d={d} /><About d={d} /></section>
    {d.state === "answering" && <section className="box" data-tone="part"><h2>{d.answer_by ? `Answer until ${dayOf(d.answer_by)}` : "Answer soon"}</h2><p>{d.answer_by ? "After that day" : "After a few days"} it is decided without your words.</p></section>}
    <section className="box"><h2>What was said</h2><Talk d={d} /></section>
    {(d.pictures.length > 0 || d.state !== "over") && <section className="box"><h2>Pictures</h2><p className="soft">The customer and whoever decides see them. They are deleted 90 days after the dispute is over. Leave out faces, addresses and anything of other customers.</p>
      <Pictures d={d} at={`/api/selling/${id}/disputes/${d.id}/pictures`} drop={(p) => open && p.side === "seller" && <Button path="/selling/picture-drop" body={{ ...body, picture: p.id }} label="Take away" ask="Take this picture away?" />} />
      {d.state !== "over" && d.pictures.filter((p) => p.side === "seller").length < 6 && <AddPicture path={`/api/selling/${id}/disputes/${d.id}/pictures`} />}</section>}
    {d.state !== "over" && <section className="box"><h2>Your answer</h2><Say path={path} body={{ ...body, do: "say" }} name="The customer and the store read this" label="Send" first={open} /></section>}
    {open && (pays ? <section className="box"><h2>Or end it yourself</h2><Amount path={path} body={{ ...body, do: "offer" }} most={d.asked} digits={digitsOf(d.currency)} currency={d.currency} name="Offer to pay back" why="A few words with it, if you like" words="words" label="Make this offer" ask="Offer to pay back %? If the customer accepts, it goes back at once." />
      <Button path={path} body={{ ...body, do: "accept" }} label={`Pay back all ${asked}`} ask={`Pay back ${asked}? That ends the dispute.`} /></section> : <section className="box"><p>You can’t pay something back here. Ask the owner.</p></section>)}
    {d.state === "decided" && !d.seller_content && pays && <section className="box" data-tone="part"><h2>The store has decided</h2><p>If you do nothing, it is carried out {d.due_at ? `on ${dayOf(d.due_at)}` : "a few days after our email to you"}.</p><Button path={path} body={{ ...body, do: "accept" }} label="I am content with it" />
      <Say path={path} body={{ ...body, do: "appeal" }} name="Why the decision is wrong" label="Ask the platform to look again" /></section>}</>
}

const Stars = ({ n }: { n: number }) => <span role="img" aria-label={`${n} of 5 stars`}>{"★".repeat(n)}{"☆".repeat(5 - n)}</span>
/** Staff read words before anybody else does. The stars count in any case. */
export function RatingsRead({ list, path }: { list: Rating[]; path: string }) {
  if (!list.length) return <p className="work-none">Nobody has rated a seller yet.</p>
  const text = (r: Rating, what: "words" | "reply") => { const words = r[what], state = r[`${what}_state`]; return words !== null && <div className="people-form"><p>{what === "reply" && <b>The seller’s answer: </b>}“{words}”</p>
    <p className="soft">{state === "waiting" ? "Nobody sees this yet." : state === "shown" ? "Everybody can read this." : `Not shown: ${whyRefused(r[`${what}_reason`])}`}</p>
    {state !== "shown" && <Button first={state === "waiting"} path={`${path}/read`} body={{ id: r.id, what, text: words }} label="Show it" />}{state !== "refused" && <Refuse path={`${path}/read`} body={{ id: r.id, what, text: words }} />}</div> }
  return <><p>The stars of every real buyer count. Read the words before others do, and refuse them only for one of the reasons. Few stars is none.</p>
    {list.map((r) => <Card key={r.id} title={r.seller_name ?? "Seller"} icon="sellers"><p><Stars n={r.stars} /> <span className="soft">{dayOf(r.at)}</span></p>{text(r, "words") || <p className="soft">Without words.</p>}{text(r, "reply")}</Card>)}</>
}
export function MyRatings({ id, r, replies }: { id: string; r: OwnRatings; replies: boolean }) {
  return <><section className="box"><h2>What buyers say</h2>{r.count ? <p><b>{(r.stars / r.count).toFixed(1)}</b> of 5 stars from {r.count} {r.count === 1 ? "buyer" : "buyers"}</p> : <p>Nobody has rated you yet. Buyers can, once their goods have arrived.</p>}<p className="soft">Words show here once the store has read them. The store reads your answer too, before others do.</p></section>
    {r.ratings.map((x) => <section key={x.id} className="box"><p><Stars n={x.stars} /> <span className="soft">{dayOf(x.at)}</span></p>{x.words && <><p>“{x.words}”</p>
      {x.reply && <p><b>You answered:</b> “{x.reply}” <span className="soft">{x.reply_state === "waiting" ? "The store hasn’t read it yet." : x.reply_state === "refused" ? `The store doesn’t show it: ${whyRefused(x.reply_reason)}` : ""}</span></p>}
      {replies && (!x.reply || x.reply_state === "refused") && <Say path="/selling/reply" body={{ id, rating: x.id }} name="Your answer. Everybody can read it" label="Send" />}</>}</section>)}</>
}
