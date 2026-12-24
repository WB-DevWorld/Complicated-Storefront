/** Runs once when the server starts. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return
  const [{ follow }, { followReviews }, { followTotals }] = await Promise.all([import("./lib/published"), import("./lib/reviews"), import("./measure/tally")])
  await Promise.all([follow(), followReviews()])
  followTotals()
}
