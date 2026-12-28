import { alerts, checkOf } from "@/lib/trouble"

export const dynamic = "force-dynamic"
/** For the monitoring: whether something went wrong here often in the last ten minutes. Whether the shop can serve at all is /healthz. */
export const GET = () => alerts({ serverErrors: checkOf("serverErrors"), ordersNotMade: checkOf("ordersNotMade"), signInFailures: checkOf("signInFailures") })
