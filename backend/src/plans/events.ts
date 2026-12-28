import { type BusinessId, event, type StoreId } from "../platform/index.js"

/** Other terms count for this store now. Ask `feeFor` which. May come twice. */
export const planChanged = event<{ store: StoreId; business: BusinessId }>("plans.changed")
/** A store owes this for a month. `test`: only tried, nobody owes it. */
export const chargeMade = event<{ id: string; store: StoreId; business: BusinessId; amount: number; currency: string; firstDay: string; until: string; test: boolean }>("plans.charge_made")
/** It was paid, or the platform lets it go. */
export const chargeSettled = event<{ id: string; store: StoreId; business: BusinessId; amount: number; currency: string; how: "paid" | "waived"; test: boolean }>("plans.charge_settled")
