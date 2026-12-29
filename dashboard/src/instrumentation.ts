import type { Instrumentation } from "next"

/** Runs once when the server starts. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return
  const { quiet } = await import("@/lib/collect"), print = console.error
  // Next.js prints a page's error whole, and with one from Postgres also what somebody typed.
  console.error = (...what: unknown[]) => print(...what.map((x) => quiet(x)))
  const [{ followDomains }, { followWants }, { followHandOver }, { followService }, { followPartners }, { followOffers }, { followListed }, { followSellers }, { followSold }, { followDelivery }, { followJoining }] = await Promise.all([import("./domain-steps"), import("./want-lines"), import("./totals"), import("./service"), import("./partners"), import("./offers"), import("./listed"), import("./sellers"), import("./sold"), import("./delivery"), import("./joining")])
  // Loaded only when the first round is due, so that a start never waits for it.
  const ready = async () => {
    const [{ default: config }, { getPayload }] = await Promise.all([import("@payload-config"), import("payload")])
    return getPayload({ config })
  }
  followDomains(ready)
  followWants(ready)
  followHandOver(ready)
  followService(ready)
  followPartners(ready)
  followOffers(ready)
  followListed(ready)
  followSellers(ready)
  followSold(ready)
  followDelivery(ready)
  followJoining(ready)
}

/** One line for each page or request that failed, to be counted, and collected when ERRORS_DSN says where. Next.js prints the error itself beside it. */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return
  const [{ clean, collect }, { trouble }] = await Promise.all([import("@/lib/collect"), import("@/lib/trouble")])
  const e = error as Error & { digest?: string }, said = { event: "server_error", page: context.routePath, method: request.method, during: context.routeType, error: e.name, reason: clean(String(e.message)), digest: e.digest }
  console.error(JSON.stringify(said))
  trouble("serverErrors")
  collect(said, error, "dashboard")
}
