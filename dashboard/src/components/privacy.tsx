import { notFound } from "next/navigation"
import type { AdminViewServerProps } from "payload"
import { isOwner } from "../access"
import { forStaff } from "../called"
import { privacyOn } from "../privacy"
import { AskPerson } from "./privacy-actions"
import { Card, Work } from "./work"

/** What this platform can't take away by itself. The same list stands in docs/architecture/ONE-PERSONS-DATA.md. */
const BY_HAND: [string, string][] = [
  ["Medusa", "Their customer record and their orders, with name, phone and address. Orders usually have to stay for the books."],
  ["ERPNext", "Their customer or lead, invoices, and the copy of a trade request."],
  ["AccessLobby", "Their account. They delete it themselves, or its team does."],
  ["Paystack and the delivery company", "What each keeps of a payment or a trip. Each has rules of its own."],
  ["Mailboxes and the mail service", "Emails the shop got and sent, and the mail service’s own log."],
  ["The newsletter", "Take the address off the list, in the list’s own software."],
  ["Reviews of products", "Look for the name they chose in the list Reviews, and delete it there. Nothing here tells whose a review is. Signed in, they can delete it themselves."],
  ["Texts by others", "Somebody may have typed their name in a note, an answer or a dispute. No search finds that surely."],
  ["Copies of the databases", "They still hold everything until they expire. After bringing one back, erase the person again."],
]

export async function PrivacyPage(props: AdminViewServerProps) {
  const { payload, user } = props.initPageResult.req
  if (!privacyOn() || !isOwner(user)) notFound()
  const { docs } = await payload.find({ collection: "shops", draft: true, depth: 0, pagination: false, overrideAccess: true, select: { name: true, key: true, called: true } })
  return <Work props={props} title="One person’s data">
    <div className="panel spent-note" role="note"><p><b>First make sure who asks.</b> Let them write from the email address it is about, or call the phone number. Somebody else could ask for their data, or have it erased.</p></div>
    <AskPerson shops={forStaff(docs).map(({ key, name }) => ({ key, name }))} />
    <Card title="What you have to do by hand"><dl className="facts">{BY_HAND.map(([where, words]) => <div key={where}><dt>{where}</dt><dd>{words}</dd></div>)}</dl></Card>
  </Work>
}
