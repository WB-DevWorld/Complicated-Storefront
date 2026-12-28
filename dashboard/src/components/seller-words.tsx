import type { Details, State } from "../sellers"

/** What staff and those who sell read about a seller. Both read the same words, so that they can talk about it. */
export const STATE: Record<State, string> = { filling: "Being filled in", waiting: "Waiting for the check", refused: "Refused", withdrawn: "Withdrawn", active: "Sells", paused: "Paused by the seller", suspended: "Suspended", closed: "Closed" }
export const TONE: Record<State, "on" | "part" | "off" | "bad"> = { filling: "part", waiting: "part", refused: "off", withdrawn: "off", active: "on", paused: "part", suspended: "bad", closed: "off" }
export const DETAIL: Record<keyof Details, string> = { name: "Name customers see", company: "Company, as registered", registration: "Registration number", tax: "Tax number", country: "Country", address: "Address", contact: "Who to talk to", email: "Email", phone: "Phone", goods: "What they sell" }
export const percent = (commission: number | null) => (commission === null ? "Not said yet" : `${commission / 100}%`)
const STEP: Record<string, string> = { began: "Began the application", joined: "Joined as a helper", left: "No longer helps", details: "Changed the details", agreed: "Agreed to the terms", send: "Sent the application", approve: "Approved", return: "Sent it back", refuse: "Refused", suspend: "Suspended", close: "Closed", pause: "Paused", leave: "Left", lapsed: "Suspended, because the new terms were not agreed to in time", limits_lifted: "Took the limits for new sellers off", limits_kept: "Keeps the limits for new sellers", limits_usual: "The usual limits count again" }
export const stepOf = (side: string, what: string) => (what === "resume" ? (side === "seller" ? "Came back from a pause" : "Ended the suspension") : STEP[what] ?? what)
export const SIDE: Record<string, string> = { seller: "Seller", store: "Store", platform: "Platform", system: "By itself" }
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
The store keeps the commission you were shown when you applied. You are paid the rest after the days you were shown, less what was paid back to customers.

6. Stopping
You can pause or leave at any time. The store can suspend or close your place and says why. Orders already paid are still delivered or paid back.

7. Changes
The store tells you about new terms before they count. If you don't agree in time, your place is suspended until you do.`
