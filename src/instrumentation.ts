import type { Instrumentation } from "next"

/** Runs once when the server starts. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return
  const [{ follow }, { followReviews }, { followTotals }, { followSold }, { followAnswers }, { followRequests }, { followBodies }, { followStores }, { followOwed }, { followLimits }] = await Promise.all([import("./lib/published"), import("./lib/reviews"), import("./measure/tally"), import("./measure/sold"), import("./lib/requests"), import("./lib/pressure"), import("./lib/bodies"), import("./lib/all-stores"), import("./order-email/owed"), import("./lib/shared-count")])
  followBodies()
  followLimits()
  followRequests()
  await Promise.all([follow(), followReviews()])
  followTotals()
  followSold()
  followAnswers()
  followStores()
  followOwed()
}

/** One line for each page or form that failed, so that failures can be counted and somebody told. */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME === "nodejs") (await import("./lib/fault")).sayFault(error, request, context)
}
