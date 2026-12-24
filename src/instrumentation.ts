/** Runs once when the server starts. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return
  const { follow } = await import("./lib/published")
  await follow()
}
