import type { Metadata } from "next"
import { headers } from "next/headers"
import { notFound } from "next/navigation"
import { APIError } from "payload"
import { personNow } from "../../../../businesses"
import { WithWords } from "../../../../components/money-actions"
import { amountOf, DIFFERENCE } from "../../../../components/money-words"
import { dayOf } from "../../../../components/when"
import { Badge } from "../../../../components/work"
import { comparedFor, moneyOn } from "../../../../money"
import { Box, reached, SignIn } from "../parts"

export const metadata: Metadata = { title: "Compared with Paystack" }
/** For the platform's own staff: where our books and Paystack differ. The comparison changes nothing by itself. */
export default async function Page() {
  if (!moneyOn()) notFound()
  const now = await personNow(await headers())
  if (!now.person) return <SignIn state={now.state} to="/business/compared" />
  return reached(async () => {
    const said = await comparedFor(now.person!).catch((error: unknown) => { if (error instanceof APIError && error.status === 404) notFound(); if (error instanceof APIError && error.status === 403) return error.message; throw error })
    if (typeof said === "string") return <section className="box"><h1>Compared with Paystack</h1><p>{said}</p><p><a href="/business">Back</a></p></section>
    const { looks, differences } = said, open = differences.filter((d) => !d.explanation)
    const sum = (x: number | null, c: string | null) => (x === null || !c ? "nothing" : amountOf(x, c))
    return <><h1>Compared with Paystack</h1><p className="soft">Each night the last seven days are compared. A difference leaves this list by itself once a later night finds that both agree.</p>
      <Box title={open.length ? `${open.length} to look at` : "Nothing to look at"} tone={open.length ? "bad" : undefined}>{differences.length ? <ul className="plain people">{differences.map((d) => <li key={d.id}><div className="person">
        <p><b>{DIFFERENCE[d.kind] ?? d.kind}</b> {d.test && <Badge tone="off">Test</Badge>} {d.explanation && <Badge tone="on">Explained</Badge>}</p>
        <p>Our books say {sum(d.ours, d.currency)}, Paystack says {sum(d.theirs, d.currency)}.</p><p className="soft">Payment {d.reference}{d.account && `, receiver ${d.account}`}, first seen on {dayOf(d.since)}</p>
        {d.explanation ? <p>“{d.explanation}”</p> : <WithWords path="/money/explain" body={{ id: d.id }} label="Write down why" say="Why do they differ?" name="why" />}</div></li>)}</ul> : <p>{looks.length ? "Our books and Paystack agree." : "Nothing was compared yet."}</p>}</Box>
      {looks.length > 0 && <Box title="The last nights"><ul className="plain money">{looks.map((l) => <li key={`${l.day} ${l.test}`}><span>{dayOf(l.day)} {l.test && <Badge tone="off">Test</Badge>}</span><span>{l.endedAt ? `${l.compared} compared, ${l.differ} differ${l.others ? `, ${l.others} not ours` : ""}` : "Didn’t finish"}</span></li>)}</ul></Box>}</>
  })
}
