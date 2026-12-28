import { event } from "../platform/index.js"

/** Something about a part is new: paid, sent, delivered, paid back, closed or cancelled. Ask `Parts` for what it is now. May come twice. */
export const partChanged = event<{ part: string }>("parts.changed")
/** Read this order in Medusa again. Only this area says it. */
export const lookAgain = event<{ order: string }>("parts.look_again")
