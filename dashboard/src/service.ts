import { partOf } from "./part"

/**
 * What customers ask, kept by the back end with BACKEND_PARTS=service (part.ts). requests.ts and wants.ts say who may
 * see and do what, and then ask it instead of this dashboard's own lists.
 */
export { keyOf, NotReached } from "./part"
export const NOT_REACHED = "What customers ask can't be reached right now. Try again in a few minutes, and look first whether your last change is there."
export const { elsewhere, ask: askService, change: changeThere, follow: followService } = partOf("service", { own: ["requests", "wants"], away: NOT_REACHED, seconds: () => Math.min(60, Number(process.env.ERPNEXT_SECONDS) || 60) })
