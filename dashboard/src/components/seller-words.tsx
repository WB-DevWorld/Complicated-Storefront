import type { Details, Dispute, Letter, State } from "../sellers"

/** What staff and those who sell read about a seller. Both read the same words, so that they can talk about it. */
export const STATE: Record<State, string> = { filling: "Being filled in", waiting: "Waiting for the check", refused: "Refused", withdrawn: "Withdrawn", active: "Sells", paused: "Paused by the seller", suspended: "Suspended", closed: "Closed" }
export const TONE: Record<State, "on" | "part" | "off" | "bad"> = { filling: "part", waiting: "part", refused: "off", withdrawn: "off", active: "on", paused: "part", suspended: "bad", closed: "off" }
export const DETAIL: Record<keyof Details, string> = { name: "Name customers see", company: "Company, as registered", registration: "Registration number", tax: "Tax number", country: "Country", address: "Address", contact: "Who to talk to", email: "Email", phone: "Phone", lang: "Language of emails", goods: "What they sell" }
export const percent = (commission: number | null) => (commission === null ? "Not said yet" : `${commission / 100}%`)
const STEP: Record<string, string> = { began: "Began the application", details: "Changed the details", agreed: "Agreed to the terms", send: "Sent the application", approve: "Approved", return: "Sent it back", refuse: "Refused", suspend: "Suspended", close: "Closed", pause: "Paused", leave: "Left", lapsed: "Suspended, because the new terms were not agreed to in time", limits_lifted: "Took the limits for new sellers off", limits_kept: "Keeps the limits for new sellers", limits_usual: "The usual limits count again" }
export const stepOf = (side: string, what: string) => (what === "resume" ? (side === "seller" ? "Came back from a pause" : "Ended the suspension") : STEP[what] ?? what)
export const SIDE: Record<string, string> = { customer: "Customer", seller: "Seller", store: "Store", platform: "Platform", system: "By itself" }

export const ABOUT: Record<Dispute["about"], string> = { late: "It hasn’t arrived", different: "It isn’t what was ordered", damaged: "It is broken or faulty", other: "Something else" }
const QUARREL: Record<Dispute["state"], string> = { answering: "Waits for the seller", judging: "Waits for a decision", decided: "Decided", appealed: "Waits for the platform", over: "Over" }
export const quarrelOf = (d: Dispute) => (d.outcome === "withdrawn" ? "Withdrawn" : d.outcome === "agreed" ? "Agreed" : QUARREL[d.state])
export const QUARREL_TONE: Record<Dispute["state"], "on" | "part" | "off" | "bad"> = { answering: "part", judging: "bad", decided: "part", appealed: "bad", over: "off" }
const SAID: Record<string, string> = { opened: "Opened it and asks for", said: "Wrote", pictured: "Added a picture", unpictured: "Took a picture away", offered: "Offered", accepted: "Agreed to", withdrew: "Withdrew it", decided: "Decided that the customer gets", appealed: "Asked the platform to look again", content: "Is content with the decision", carried: "It was carried out. The customer gets", silent: "The seller’s days to answer are over" }
const LETTER: Record<string, string> = { opened: "a new dispute", said: "a new message", offered: "an offer", accepted: "an agreement", reminder: "that the days to answer are nearly over", withdrew: "that it was withdrawn", decided: "the store’s decision", final: "the platform’s decision", appealed: "that the platform was asked", over: "that it was carried out" }
export const letterOf = (l: Letter) => `${l.side === "seller" ? "To the seller" : "To the customer"}: ${LETTER[l.what] ?? l.what}`
export const LETTER_STATE: Record<Letter["state"], string> = { asking: "On its way", waiting: "On its way", sending: "On its way", sent: "Sent", told: "Told in another way", nowhere: "Not sent: we have no address", failed: "Not sent: the mail service refused it", unsure: "Nobody knows whether it was sent" }
export const saidOf = (what: string) => SAID[what] ?? what
/** Few stars is not a reason to refuse words, and there is no such choice. */
export const REFUSED = { "off-topic": "Not about buying from this seller", insult: "Insults or hate", private: "Holds somebody’s private details", advert: "An advert or a link", fake: "Fake, or paid for", unlawful: "Against the law" } as const
export const whyRefused = (reason: string | null) => REFUSED[reason as keyof typeof REFUSED] ?? reason

export const TONGUES = { en: "English", fr: "French" } as const
/** One answer of a seller, as people read it. */
export const shownOf = (d: keyof Details, x: Details) => (d === "country" ? countryOf(x.country) : d === "lang" ? TONGUES[x.lang as keyof typeof TONGUES] ?? "By the country" : x[d])
const names = new Intl.DisplayNames("en", { type: "region" })
export const countryOf = (code: string | null) => { try { return code && names.of(code.toUpperCase()) } catch { return code } }

/** A start for a store's terms, so that a lawyer has something to change. */
export const DRAFT = `DRAFT. NOT CHECKED BY A LAWYER. Only for a trial with sellers we know.

1. Who sells
You sell to the customer yourself, under your own name. The store shows your goods, takes the payment and passes the order on to you.

2. Your goods
You sell only what you may sell, describe it truthfully, and have it in stock. Forged, dangerous and forbidden goods are not allowed.

3. Orders
You pack each paid order in the time the store shows, and say when it has left. You use a customer's name, address and phone number only to deliver that order or to take it back.

4. Returns and complaints
You answer the store and the customer about returns, faults and disputes. If you and the customer don't agree, the store decides as it has told you, and the platform can decide otherwise.

5. Money
The store keeps the commission you were shown when you applied. The rest is yours, less what was paid back to customers. You were also shown when you get it.

6. Stopping
You can pause or leave at any time. The store can suspend or close your place and says why. Orders already paid are still delivered or paid back.

7. Changes
The store tells you about new terms before they count. If you don't agree in time, your place is suspended until you do.`
