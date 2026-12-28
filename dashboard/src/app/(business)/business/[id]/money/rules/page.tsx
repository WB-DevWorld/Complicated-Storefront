import type { Metadata } from "next"
import { headers } from "next/headers"
import { notFound } from "next/navigation"
import { APIError } from "payload"
import { atOf, personNow } from "../../../../../../businesses"
import { RulesForm } from "../../../../../../components/money-actions"
import { percentOf, RULES } from "../../../../../../components/money-words"
import { moneyOn, type Rules, rulesIn } from "../../../../../../money"
import { Box, reached, SignIn } from "../../../parts"

export const metadata: Metadata = { title: "How money is handled" }
const chosen = <K extends keyof typeof RULES>(rules: Rules, k: K) => (RULES[k].choices as [unknown, string][]).find(([v]) => v === rules[k])?.[1] ?? String(rules[k])

/** The rules of a store's money: for its people to read, and for the platform's staff to change. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, at = atOf(id)
  if (!moneyOn() || !at || !("store" in at)) notFound()
  const now = await personNow(await headers()), person = now.person, money = `/business/${id}/money`
  if (!person) return <SignIn state={now.state} to={`${money}/rules`} />
  return reached(async () => {
    const said = await rulesIn(person, id).catch((error: unknown) => { if (error instanceof APIError && error.status === 404) notFound(); if (error instanceof APIError && error.status === 403) return error.message; throw error })
    if (typeof said === "string") return <section className="box"><h1>How money is handled</h1><p>{said}</p><p><a href="/business">See where you work</a></p></section>
    const { rules, may } = said
    return <><p><a href={money}>Back to the money</a></p><h1>How money is handled</h1>
      <Box title="The rules now">{may ? <RulesForm store={id} now={rules} /> : <dl className="facts">{(Object.keys(RULES) as (keyof typeof RULES)[]).map((k) => <div key={k}><dt>{RULES[k].ask}</dt><dd>{chosen(rules, k)}</dd></div>)}
        <div><dt>The most that Paystack’s fee can be</dt><dd>{percentOf(rules.feeAtMost)}</dd></div><div><dt>The smallest payout, in the smallest coin</dt><dd>{rules.leastPayout}</dd></div></dl>}
        <p className="soft">{may ? "Paystack and a lawyer have to say first which of these are allowed. An order that is paid keeps the rules it was paid with, and old rules stay on record." : "Only the platform’s staff change these. An order that is paid keeps the rules it was paid with."}</p></Box></>
  })
}
