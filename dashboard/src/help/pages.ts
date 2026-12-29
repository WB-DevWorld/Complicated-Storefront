import { SELLER } from "./seller"
import { STORE } from "./store"
import { type Help, stands, type Who } from "./words"

export const ALL: { who: Who; name: string; list: Help[] }[] = [{ who: "store", name: "If you run a store", list: STORE }, { who: "seller", name: "If you sell in somebody else’s store", list: SELLER }]
/** Those whose screens are switched on here. */
export const shown = () => ALL.map((g) => ({ ...g, list: g.list.filter(stands) })).filter((g) => g.list.length)
/** For the link in the headers, which works in the browser. */
export const places = () => shown().flatMap((g) => g.list.map((h) => ({ to: `/help/${g.who}/${h.id}`, at: h.at })))
