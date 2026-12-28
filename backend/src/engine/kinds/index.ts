import { channelKind } from "./channel.js"
import { deliveryOptionKind } from "./delivery-option.js"
import { keyKind } from "./key.js"
import type { Kind } from "./kind.js"
import { offerKind } from "./offer.js"
import { parcelKind } from "./parcel.js"
import { refundKind } from "./refund.js"
import { shippingProfileKind } from "./shipping-profile.js"
import { stockPlaceKind } from "./stock-place.js"

/** Every kind of thing we make in Medusa. A new one: its file here and one line. */
export const KINDS: Kind[] = [channelKind, keyKind, stockPlaceKind, shippingProfileKind, offerKind, parcelKind, refundKind, deliveryOptionKind] as unknown as Kind[]
