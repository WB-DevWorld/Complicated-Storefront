/** Runs once when the server starts. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return
  const { followDomains } = await import("./domain-steps")
  // Loaded only when the first round is due, so that a start never waits for it.
  followDomains(async () => {
    const [{ default: config }, { getPayload }] = await Promise.all([import("@payload-config"), import("payload")])
    return getPayload({ config })
  })
}
