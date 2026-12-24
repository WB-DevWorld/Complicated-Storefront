/**
 * Prepares one shop's newsletter in Brevo, and prints the part to add to the shop's record:
 *
 *   BREVO_KEY=… node scripts/newsletter-setup.ts CETECH news@example.com CETECH_NEWSLETTER_KEY
 *
 * It makes a folder, the shop's own list and three fields, unless they are there. It emails nobody.
 */
export {}
const [name, from, keyEnv] = process.argv.slice(2), key = process.env.BREVO_KEY
if (!name || !from || !/^[A-Z0-9_]+_NEWSLETTER_KEY$/.test(keyEnv ?? "") || !key) {
  console.error("Usage: BREVO_KEY=… node scripts/newsletter-setup.ts <shop name> <sender's address> <NAME_NEWSLETTER_KEY>")
  process.exit(2)
}
async function call<T>(path: string, body?: object): Promise<T> {
  const answer = await fetch(`${process.env.BREVO_URL ?? "https://api.brevo.com/v3"}${path}`, { method: body ? "POST" : "GET", headers: { "api-key": key!, accept: "application/json", "content-type": "application/json" }, body: body && JSON.stringify(body) })
  const text = await answer.text()
  if (!answer.ok) throw new Error(`${path}: ${answer.status} ${text.slice(0, 200)}`)
  return (text ? JSON.parse(text) : {}) as T
}
type Named = { id: number; name: string }
async function named(kind: "folders" | "lists", wanted: string, more: object = {}) {
  for (let offset = 0; ; offset += 50) {
    const page = (await call<Record<string, Named[] | undefined>>(`/contacts/${kind}?limit=50&offset=${offset}`))[kind] ?? []
    const had = page.find((x) => x.name === wanted)
    if (had) return had.id
    if (page.length < 50) return (await call<Named>(`/contacts/${kind}`, { name: wanted, ...more })).id
  }
}

const { senders } = await call<{ senders: { email: string; active: boolean }[] }>("/senders")
if (!senders.some((s) => s.active && s.email.toLowerCase() === from.toLowerCase())) throw new Error(`Brevo has not checked the sender ${from} yet: add it under Senders, and its domain with it`)
const { attributes } = await call<{ attributes: { name: string }[] }>("/contacts/attributes")
for (const [field, type] of [["SHOP_LANGUAGE", "text"], ["SHOP_COUNTRY", "text"], ["CONFIRMED_ON", "date"]] as const)
  if (!attributes.some((a) => a.name === field)) await call(`/contacts/attributes/normal/${field}`, { type })
const list = await named("lists", `${name} newsletter`, { folderId: await named("folders", "Newsletters") })
console.log(JSON.stringify({ newsletter: { service: "brevo", list, keyEnv, from } }, null, 2))
