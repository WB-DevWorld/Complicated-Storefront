import { type BusinessId, event, type PlaceId, type StoreId } from "../platform/index.js"

// Each only says that something is new or different. Ask the registry how it is now: events may come late or twice.
// `business`: whose record it is, so that waiting jobs take turns by business.
export const businessChanged = event<{ business: BusinessId }>("registry.business_changed")
export const storeChanged = event<{ store: StoreId; business: BusinessId }>("registry.store_changed")
export const placeChanged = event<{ place: PlaceId; business: BusinessId }>("registry.place_changed")
/** Whether this place may sell now (`Place.sells`) is different, whatever the reason: the place, the store, or one of the two businesses. */
export const selling = event<{ place: PlaceId; business: BusinessId }>("registry.selling")
