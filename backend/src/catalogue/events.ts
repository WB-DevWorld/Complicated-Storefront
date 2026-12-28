import { event } from "../platform/index.js"

/** A shopper may now see something else of this offer, or nothing any more. Ask `Offers.shown` what. */
export const offerChanged = event<{ offer: string }>("catalogue.offer-changed")
