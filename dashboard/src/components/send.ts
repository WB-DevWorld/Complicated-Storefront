/** Sends something to the dashboard and gives its answer, or an error in words for people. */
export async function send<T = { done: boolean }>(path: string, body: object): Promise<T> {
  let answer: Response
  try { answer = await fetch(`/api${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }) } catch { throw new Error("No connection. Please try again.") }
  const said = await answer.json().catch(() => null) as (T & { errors?: { message?: string }[] }) | null
  if (!answer.ok || !said) throw Object.assign(new Error(said?.errors?.[0]?.message ?? "That didn't work. Please try again."), { status: answer.status })
  return said
}
