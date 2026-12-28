import { partOf } from "./part"

/**
 * What customers ask, kept by the back end with BACKEND_PARTS=service (part.ts). requests.ts and wants.ts say who may
 * see and do what, and then ask it instead of this dashboard's own lists.
 */
export { keyOf, NotReached } from "./part"
export const NOT_REACHED = "What customers ask can't be reached right now. Try again in a few minutes, and look first whether your last change is there."
export const { elsewhere, ask: askService, change: changeThere, follow: followService } = partOf("service", { own: [
  { collection: "wants", from: "wants", to: "wants", as: "'outside', coalesce(t.outside, false)" },
  { collection: "requests", from: "requests", to: "requests", as: `'assigned', t.assigned_id, 'urgent', coalesce(t.urgent, false), 'order_own', coalesce(t.order_own, false), 'gone', coalesce(t.gone, false)` },
  { collection: "request-messages", from: "request_messages", to: "request_messages" },
  { collection: "want-lines", from: "want_lines", to: "want_lines", as: "'fixed', coalesce(t.fixed, false)" },
], away: NOT_REACHED, also: "trade", seconds: () => Math.min(60, Number(process.env.ERPNEXT_SECONDS) || 60) })
