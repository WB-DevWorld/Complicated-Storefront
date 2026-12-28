import type { z } from "zod"
import type { MedusaAdmin } from "../medusa.js"

export type Made = { /** Medusa's number for it. */ medusa: string; /** What the asking area needs from it, never a secret. */ gave?: Record<string, string>; /** What was made inside it and has an id of ours too, such as each version of an offer. */ parts?: { kind: string; id: string; medusa: string }[] }
/** What the engine linked before: null while it isn't there. */
export type Linked = (kind: string, id: string) => Promise<string | null>
export type Ask<F> = { id: string; business: string; facts: F; /** Its number in Medusa, if we made it before. */ had: string | null; linked: Linked; /** Grows with every wish. */ version: number; medusa: MedusaAdmin }

/**
 * One kind of thing in Medusa. `put` makes it, or brings it to what `facts` say. It may run twice, and may have been cut
 * off anywhere the last time, so it looks for what it made before it makes anything: by `had`, else by our own id, which
 * it leaves on the thing.
 */
export type Kind<S extends z.ZodType = z.ZodType> = { name: string; facts: S; put(ask: Ask<z.output<S>>): Promise<Made> }
export const kind = <S extends z.ZodType>(k: Kind<S>) => k

/** Something else is needed in Medusa first: what `linked` answered null to. The wish waits until that is made. */
export class NotYet extends Error {}
