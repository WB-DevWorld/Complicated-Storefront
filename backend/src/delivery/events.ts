import { event } from "../platform/index.js"

/** The next step of this trip is due. Only this area says it. */
export const tripDue = event<{ trip: string }>("delivery.trip_due")
