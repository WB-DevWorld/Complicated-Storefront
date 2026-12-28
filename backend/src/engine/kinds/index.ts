import { channelKind } from "./channel.js"
import { keyKind } from "./key.js"
import type { Kind } from "./kind.js"
import { stockPlaceKind } from "./stock-place.js"

/** Every kind of thing we make in Medusa. A new one: its file here and one line. */
export const KINDS: Kind[] = [channelKind, keyKind, stockPlaceKind] as unknown as Kind[]
