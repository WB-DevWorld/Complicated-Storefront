import type { Kind, Stage, State, Step as Bought } from "@/settings/support"

/**
 * Where a piece of work stands, what comes next, and whose turn it is. Each kind of work has its steps
 * here and nowhere else, so that the list, the first page and the page of the work itself always say the
 * same. Only from what the server knows: nothing here is remembered, and nothing here allows anything.
 * How it is meant: docs/architecture/STAFF-WORKFLOW.md.
 */
export type Mark = "done" | "now" | "left"
export type Journey = { steps: { name: string; mark: Mark; /** Where that step is, when it can be opened by itself. */ to?: string }[]; /** What to do now, as a sentence. */ say: string; /** In a list, in a few words. */ short: string; help?: string; /** Whose turn it is. "you": whoever may do this in the shop. */ turn: "you" | "other" | "none"; who: string }
const along = (names: string[], now: number) => names.map((name, i) => ({ name, mark: i < now ? "done" as const : i === now ? "now" as const : "left" as const }))
const YOU = { turn: "you", who: "Your turn" } as const, OVER = { turn: "none", who: "Nobody has to do anything" } as const
const CUSTOMER = { turn: "other", who: "The customer’s turn" } as const

// ---- What customers ask, and returns ----
export type Asked = { kind: Kind; state: State; stage: Stage | null; /** Staff wrote to the customer after they decided about the return. Only the page of the request knows it. */ told?: boolean }
export function requestJourney({ kind, state, stage, told }: Asked): Journey {
  const waits = state === "waiting"
  if (kind === "return") {
    const no = stage === "refused", names = ["Customer asks", "We decide", "We tell the customer", ...(no ? [] : ["Goods come back", "We pay back"]), "Finished"], at = (i: number) => ({ steps: along(names, i) })
    if (state === "closed") return { ...at(names.length), ...OVER, say: no ? "This return was refused, and is closed" : stage === "refunded" ? "This return is finished" : "This return is closed", short: "Closed" }
    if ((!stage || stage === "asked") && !waits) return { ...at(1), ...CUSTOMER, say: "You wrote to the customer. Decide when you know enough", short: "Customer reads it", help: "If the customer writes again, this comes back to “Waiting for us” by itself. You can also decide now." }
    if (!stage || stage === "asked") return { ...at(1), ...YOU, say: "Decide about this return", short: "Decide about the return", help: "Read what the customer wrote and look at the order. If something is unclear, ask the customer first, in the box for the answer." }
    if (waits && told && stage !== "refunded") return { ...at(stage === "arrived" ? 4 : no ? 3 : 3), ...YOU, say: "The customer wrote again: answer them", short: "Answer the customer", help: "The return itself stays where it is." }
    if (no) return waits ? { ...at(2), ...YOU, say: "Tell the customer why not", short: "Answer the customer", help: "The customer’s page says that we can’t take it back. It doesn’t say why." } : { ...at(3), ...CUSTOMER, say: "The customer knows. Close it when there is nothing more to say", short: "Refused, and told" }
    if (stage === "agreed") return waits ? { ...at(2), ...YOU, say: "Tell the customer how to send the goods back", short: "Answer the customer", help: "Say where to bring them, or on which day we collect them, and what to put in the parcel." }
      : { ...at(3), ...CUSTOMER, say: "Wait for the goods", short: "Wait for the goods", help: "When they are here, check them against what the customer wrote. Then say so below." }
    if (stage === "arrived") return { ...at(4), ...YOU, say: "Pay the customer back", short: "Pay the customer back", help: "Money and stock are changed in Medusa and ERPNext, by whoever may do that there." }
    return waits ? { ...at(5), ...YOU, say: "Tell the customer that the money is on its way", short: "Tell the customer, and close", help: "That is the last step. “Send and close” finishes this return." } : { ...at(5), ...CUSTOMER, say: "Paid back, and the customer knows. Close it when there is nothing more to say", short: "Paid back, and told" }
  }
  const quote = kind === "quote", names = quote ? ["Customer asks for a price", "We send a price", "Customer decides", "Finished"] : ["Customer asks", "We answer", "Customer reads it", "Finished"], at = (i: number) => ({ steps: along(names, i) })
  if (state === "closed") return { ...at(names.length), ...OVER, say: "This is finished", short: "Closed", help: "If the customer writes again, it opens by itself." }
  if (waits) return quote ? { ...at(1), ...YOU, say: "Send this customer a price", short: "Send a price" } : { ...at(1), ...YOU, say: "Answer the customer", short: "Answer the customer" }
  return { ...at(2), ...CUSTOMER, say: quote ? "The customer has your price, and decides" : "You are done here for now", short: quote ? "Customer decides" : "Customer reads it", help: "If the customer writes again, this comes back to “Waiting for us” by itself." }
}

// ---- What customers ask for that the shop doesn't have ----
export type Wish = { step: Bought; /** The shop can find it again in Medusa by itself. */ known: boolean; /** ERPNext gets it by itself, so nobody makes a Material Request by hand. */ auto: boolean; /** It stands there already. */ sent?: boolean; /** Another business sells it, so ERPNext has no part in it. */ outside?: boolean; /** Customers who haven't heard yet. */ untold: number; /** Who heard, but only by a note to call them. */ toCall: number }
const people = (n: number) => `${n.toLocaleString("en")} ${n === 1 ? "customer" : "customers"}`
export function wantJourney({ step, known, auto, sent, outside, untold, toCall }: Wish): Journey {
  const no = step === "declined", names = no ? ["Customers ask", "We decide", "We tell them"] : ["Customers ask", "We decide", "We buy it", "On its way to us", "In the shop"], at = (i: number) => ({ steps: along(names, i) })
  if (no) return untold ? { ...at(2), ...YOU, say: `Tell ${people(untold)} that we can’t get it`, short: "Tell the customers", help: "Nobody has told them yet, and nothing goes out by itself." } : { ...at(3), ...OVER, say: "We can’t get it, and everybody knows", short: "Finished" }
  if (step === "asked" && auto && sent) return { ...at(1), turn: "other", who: "A buyer in ERPNext", say: "ERPNext has it, and a buyer decides there", short: "ERPNext has it", help: "Where each line stands is under “In ERPNext” on this page. Don’t make another Material Request by hand." }
  if (step === "asked") return auto ? { ...at(1), turn: "other", who: "A buyer in ERPNext", say: "ERPNext gets this by itself", short: "Goes to ERPNext", help: "Within a few minutes it stands there on a draft Material Request, which a buyer checks and submits. Don’t make another one by hand." } : { ...at(1), ...YOU, say: outside ? "Ask the business that sells it" : "Decide whether to buy it", short: outside ? "Ask who sells it" : "Decide whether to buy it" }
  if (step === "buying") return { ...at(2), turn: auto ? "other" : "you", who: auto ? "A buyer in ERPNext" : "Your turn, when the supplier has sent it", say: "Say when it is on its way", short: "Being bought", help: "Customers see “We are buying it”, and the expected day." }
  if (step === "coming" && !known) return { ...at(3), ...YOU, say: outside ? "Write down the seller's own number for it" : "Write down the item number ERPNext gave it", short: "Write the item number", help: "Without that number the shop can’t see that it is here, and nobody hears of it." }
  if (step === "coming") return { ...at(3), turn: "other", who: "Whoever receives goods, and whoever puts products in the shop", say: "Nothing to do here now", short: "On its way", help: `${outside ? "The business that sells it puts it in the shop." : "It is received in ERPNext, checked in the PIM and sent to the shop."} As soon as customers can buy it, they are told by themselves.` }
  return toCall ? { ...at(4), ...YOU, say: `Call ${people(toCall)}: they gave only a phone number`, short: "Call the customers" } : untold ? { ...at(4), ...YOU, say: `Tell ${people(untold)} that it is here`, short: "Tell the customers" } : { ...at(5), ...OVER, say: "It is in the shop, and everybody knows", short: "Finished" }
}

// ---- Orders ----
/** What has to be done with an order. Medusa has the order, and staff do it there and in ERPNext: this only says what is next. */
export const TODO = { pack: "To pack", money: "Payment to check", send: "To send or hand over", way: "On its way", look: "Needs a look", unpaid: "Not paid yet", done: "Finished", off: "Cancelled" } as const
export type Todo = keyof typeof TODO
export type Sold = { status: string; payment: string; delivery: string }
export function todoOf({ status, payment, delivery }: Sold): Todo {
  if (status === "canceled" || delivery === "canceled" && payment === "canceled") return "off"
  if (delivery === "delivered" || status === "completed" || status === "archived") return "done"
  if (status === "requires_action" || ["requires_action", "partially_refunded", "partially_captured", "partially_authorized"].includes(payment) || ["partially_shipped", "partially_delivered", "canceled"].includes(delivery)) return "look"
  if (payment === "refunded") return delivery === "not_fulfilled" ? "off" : "look"
  if (payment === "authorized") return "money"
  if (payment !== "captured") return delivery === "not_fulfilled" ? "unpaid" : "look"
  return delivery === "shipped" ? "way" : delivery === "fulfilled" ? "send" : "pack"
}
/** Its name begins with "Pick up" in Medusa, which has no other word for it on an order (the shop's `pickedUp`). */
export const pickedUp = (choices: { name: string }[]) => choices.length > 0 && choices.every((c) => /^pick up\b/i.test(c.name))
export function orderJourney(o: Sold & { pickup: boolean; /** Staff pressed "Ready to Collect" in ERPNext. */ ready: boolean }): Journey {
  const todo = todoOf(o), paid = ["captured", "partially_refunded", "refunded"].includes(o.payment), packed = ["fulfilled", "partially_shipped", "shipped", "partially_delivered", "delivered"].includes(o.delivery), over = o.delivery === "delivered"
  const all: [string, boolean][] = o.pickup ? [["Ordered", true], ["Paid", paid], ["Packed", packed], ["Ready to collect", o.ready || over], ["Collected", over]] : [["Ordered", true], ["Paid", paid], ["Packed", packed], ["Sent", ["shipped", "partially_delivered", "delivered"].includes(o.delivery)], ["Delivered", over]]
  const first = todo === "off" ? -1 : all.findIndex(([, done]) => !done), steps = all.map(([name, done], i) => ({ name, mark: done ? "done" as const : i === first ? "now" as const : "left" as const })), short = TODO[todo]
  if (todo === "off") return { steps, short, ...OVER, say: o.payment === "refunded" ? "This order was paid back. Don’t send anything" : "This order was cancelled. Don’t send anything" }
  if (todo === "done") return { steps, short, ...OVER, say: "This order is finished" }
  if (todo === "unpaid") return { steps, short, ...CUSTOMER, say: "Not paid yet. Don’t pack it", help: "As soon as the money is there, this order stands under “To pack”." }
  if (todo === "money") return { steps, short, turn: "other", who: "Whoever checks payments", say: "Somebody has to find this payment first. Don’t pack it yet", help: "The customer says they paid, by Mobile Money for instance, and nobody has confirmed it. Whoever checks payments looks for the money, and captures the payment in Medusa." }
  if (todo === "look") return { steps, short, ...YOU, say: "Something about this order is unusual. Look at it in Medusa", help: "It is partly paid, partly paid back or partly sent, or its packing was undone. Find out what still has to go out before you pack or send anything." }
  if (todo === "pack") return { steps, short, ...YOU, say: o.delivery === "partially_fulfilled" ? "Pack the rest of this order" : "Pack this order" }
  if (todo === "way") return { steps, short, turn: "other", who: o.pickup ? "The customer’s turn" : "The rider", say: "On its way to the customer", help: "When the customer has it, press “Mark as delivered” in Medusa." }
  if (!o.pickup) return { steps, short, ...YOU, say: "Give this parcel to the rider" }
  return o.ready ? { steps, short, ...CUSTOMER, say: "The customer comes for it", help: "Did somebody tell them that it is ready, and exactly where to come? If you don’t know, call them: the message may not go out by itself." } : { steps, short, ...YOU, say: "Tell the customer that it is ready, and where to come" }
}
