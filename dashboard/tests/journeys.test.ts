import { describe, expect, it } from "vitest"
import { type Asked, type Journey, orderJourney, pickedUp, requestJourney, todoOf, type Wish, wantJourney } from "../src/journeys"

const now = (j: Journey) => j.steps.find((s) => s.mark === "now")?.name ?? null
/** Everything done stands before the step of now, and everything left after it. */
const inOrder = (j: Journey) => { const marks = j.steps.map((s) => s.mark).join(" "); expect(marks).toMatch(/^(done ?)*(now ?)?(left ?)*$/); expect(j.say.length * j.short.length * j.who.length).toBeGreaterThan(0) }

describe("a return", () => {
  const at = (more: Partial<Asked>) => { const j = requestJourney({ kind: "return", state: "waiting", stage: "asked", ...more }); inOrder(j); return [now(j), j.turn, j.short] }
  it("goes from one step to the next, and says whose turn it is", () => {
    expect(at({})).toEqual(["We decide", "you", "Decide about the return"])
    expect(at({ state: "answered" })).toEqual(["We decide", "other", "Customer reads it"])
    expect(at({ stage: "agreed" })).toEqual(["We tell the customer", "you", "Answer the customer"])
    expect(at({ stage: "agreed", state: "answered" })).toEqual(["Goods come back", "other", "Wait for the goods"])
    expect(at({ stage: "agreed", told: true })).toEqual(["Goods come back", "you", "Answer the customer"])
    expect(at({ stage: "arrived", state: "answered" })).toEqual(["We pay back", "you", "Pay the customer back"])
    expect(at({ stage: "refunded" })).toEqual(["Finished", "you", "Tell the customer, and close"])
    expect(at({ stage: "refunded", state: "closed" })).toEqual([null, "none", "Closed"])
  })
  it("that is refused has no goods and no money in it", () => {
    const j = requestJourney({ kind: "return", state: "waiting", stage: "refused" }); expect(j.steps.map((s) => s.name)).toEqual(["Customer asks", "We decide", "We tell the customer", "Finished"]); expect(j.turn).toBe("you")
  })
})
it("a question and a request for a price come back when the customer writes again", () => {
  for (const kind of ["question", "quote", "wanted"] as const) for (const [state, turn] of [["waiting", "you"], ["answered", "other"], ["closed", "none"]] as const) { const j = requestJourney({ kind, state, stage: null }); inOrder(j); expect(j.turn, `${kind} ${state}`).toBe(turn) }
})
describe("something customers ask for", () => {
  const at = (more: Partial<Wish>) => { const j = wantJourney({ step: "asked", known: true, auto: false, untold: 2, toCall: 0, ...more }); inOrder(j); return [now(j), j.turn] }
  it("is decided, bought and on its way", () => {
    expect(at({})).toEqual(["We decide", "you"]); expect(at({ auto: true })).toEqual(["We decide", "other"]); expect(at({ step: "buying" })).toEqual(["We buy it", "you"]); expect(at({ step: "coming" })).toEqual(["On its way to us", "other"])
    // Already there: nobody is told that it goes there some time.
    expect(wantJourney({ step: "asked", known: true, auto: true, sent: true, untold: 2, toCall: 0 })).toMatchObject({ turn: "other", short: "ERPNext has it" })
    expect(at({ step: "here", untold: 0 })).toEqual([null, "none"]); expect(at({ step: "here", untold: 0, toCall: 1 })).toEqual(["In the shop", "you"])
  })
  it("without an item number nobody would ever hear of it, so that comes first", () => expect(at({ step: "coming", known: false })).toEqual(["On its way to us", "you"]))
  it("that we can't get isn't finished before the customers know", () => { expect(at({ step: "declined" })).toEqual(["We tell them", "you"]); expect(at({ step: "declined", untold: 0 })).toEqual([null, "none"]) })
})
describe("an order", () => {
  const sold = (payment: string, delivery: string, status = "pending") => ({ status, payment, delivery })
  it("is packed only when all of the money is there", () => {
    expect(todoOf(sold("captured", "not_fulfilled"))).toBe("pack"); expect(todoOf(sold("captured", "partially_fulfilled"))).toBe("pack"); expect(todoOf(sold("authorized", "not_fulfilled"))).toBe("money")
    for (const unpaid of ["not_paid", "awaiting", "canceled"]) expect(todoOf(sold(unpaid, "not_fulfilled")), unpaid).toBe("unpaid")
    expect(todoOf(sold("partially_captured", "not_fulfilled"))).toBe("look"); expect(todoOf(sold("something_new", "not_fulfilled"))).toBe("unpaid")
  })
  it("that is cancelled or paid back is never packed", () => { expect(todoOf(sold("captured", "not_fulfilled", "canceled"))).toBe("off"); expect(todoOf(sold("refunded", "not_fulfilled"))).toBe("off"); expect(todoOf(sold("partially_refunded", "not_fulfilled"))).toBe("look") })
  it("goes on until the customer has it", () => {
    const at = (delivery: string, pickup = false, ready = false) => { const j = orderJourney({ ...sold("captured", delivery), pickup, ready }); inOrder(j); return [now(j), j.turn] }
    expect(at("not_fulfilled")).toEqual(["Packed", "you"]); expect(at("fulfilled")).toEqual(["Sent", "you"]); expect(at("shipped")).toEqual(["Delivered", "other"]); expect(at("delivered")).toEqual([null, "none"])
    expect(at("fulfilled", true)).toEqual(["Ready to collect", "you"]); expect(at("fulfilled", true, true)).toEqual(["Collected", "other"])
  })
  it("is a pickup only when every way of it is one", () => { expect(pickedUp([{ name: "Pick up at the store" }])).toBe(true); expect(pickedUp([{ name: "Next-day delivery" }])).toBe(false); expect(pickedUp([])).toBe(false); expect(pickedUp([{ name: "Pick up at the store" }, { name: "Next-day delivery" }])).toBe(false) })
})
