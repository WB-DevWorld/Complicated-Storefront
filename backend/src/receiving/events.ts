import { type BusinessId, event, type PlaceId } from "../platform/index.js"

/** From now on another account counts for this seller place, or none does. Ask `accountFor` which. May come twice. */
export const accountChanged = event<{ place: PlaceId; business: BusinessId }>("receiving.account_changed")
/** Somebody asked for another account, which counts from `from`. For whoever warns the business. */
export const changeAsked = event<{ place: PlaceId; business: BusinessId; from: string }>("receiving.change_asked")
