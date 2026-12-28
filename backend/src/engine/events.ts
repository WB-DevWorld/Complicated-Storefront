import { event } from "../platform/index.js"

/** `id`: our id of what is wanted. `about`: the asking area's own words, given back with the answer. */
type Of = { kind: string; id: string; business: string; about: string }
/** Something should be in Medusa as `facts` say. Said by `want`, which numbers it: an older wish never undoes a newer one. */
export const wanted = event<Of & { facts: object; version: string }>("engine.wanted")
/** It is there now, exactly so. May come twice. */
export const done = event<Of & { medusa: string; gave: Record<string, string> }>("engine.done")
/** Medusa won't have it, and trying again won't help. */
export const refused = event<Of & { why: string }>("engine.refused")
