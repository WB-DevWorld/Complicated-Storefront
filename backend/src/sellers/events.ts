import { event, type PlaceId } from "../platform/index.js"

/** What buyers say about a seller is new. Ask `Ratings.of` for what it is now. May come twice. */
export const ratingChanged = event<{ place: PlaceId }>("sellers.rating_changed")
