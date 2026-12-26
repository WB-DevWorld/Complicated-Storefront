import { event } from "../platform/index.js"

/** An order was read anew, because it was made, paid, cancelled or paid back. Ask `Sales` for what it is now. */
export const orderChanged = event<{ order: string }>("sales.order_changed")
/** Only for this area: Medusa said that an order changed, and it has to be read. */
export const orderNoticed = event<{ order: string }>("sales.order_noticed")
