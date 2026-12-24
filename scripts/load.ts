// Many people browsing a shop at once. It only reads pages, and asks for no pictures.
//
//   node scripts/load.ts https://example.com/shop/gh/en          50 people for a minute
//   node scripts/load.ts https://example.com/shop/gh/en 100 30   100 people for 30 seconds
//
// With EDGE_KEY it asks the server of a shop under a path of another website directly, as before an opening:
//   EDGE_KEY=… node scripts/load.ts https://<hosting name>/shop/gh/en
//
// Pass mark (docs/plan/PASS-MARKS.md): 95% of pages in under a second, and no errors. Times include
// the network between this computer and the shop. Ask whoever runs the shop before pointing it at one.
const [address, people = "50", seconds = "60"] = process.argv.slice(2)
if (!address) { console.error("Give the address of a shop's home page"); process.exit(2) }
const headers: Record<string, string> = process.env.EDGE_KEY ? { "x-edge-key": process.env.EDGE_KEY } : {}
const home = new URL(address.replace(/\/+$/, ""))
const links = async (page: string, kind: string) => {
  const html = await (await fetch(page, { headers })).text()
  return [...new Set([...html.matchAll(/href="([^"]+)"/g)].map((m) => new URL(m[1]!.replaceAll("&amp;", "&"), home).href))].filter((u) => u.startsWith(`${home.href}/${kind}/`) && !u.includes("?"))
}
const categories = await links(home.href, "categories"), products = new Set(await links(home.href, "products"))
for (const c of categories.slice(0, 10)) for (const p of await links(c, "products")) products.add(p)
const kinds: Record<string, string[]> = { home: [home.href], product: [...products], category: categories, search: ["paint", "drill", "tape"].map((q) => `${home.href}/search?q=${q}`) }
const names = Object.keys(kinds).filter((k) => kinds[k]!.length), pick = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)]!
console.log(`${people} people, ${seconds} s. Addresses found: ${names.map((k) => `${k} ${kinds[k]!.length}`).join(", ")}`)

const took: Record<string, number[]> = {}, wrong: Record<string, number> = {}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms)), end = Date.now() + Number(seconds) * 1000
await Promise.all(Array.from({ length: Number(people) }, async () => {
  await wait(Math.random() * 4000)
  while (Date.now() < end) {
    const kind = pick(names), began = performance.now()
    try {
      const answer = await fetch(pick(kinds[kind]!), { headers, redirect: "manual", signal: AbortSignal.timeout(30_000) }); await answer.text()
      if (answer.status !== 200) wrong[`${kind} answered ${answer.status}`] = (wrong[`${kind} answered ${answer.status}`] ?? 0) + 1
    } catch (e) { wrong[`${kind}: ${(e as Error).name}`] = (wrong[`${kind}: ${(e as Error).name}`] ?? 0) + 1 }
    ;(took[kind] ??= []).push(performance.now() - began)
    await wait(2000 + Math.random() * 4000) // reading
  }
}))
const at = (list: number[], share: number) => Math.round(list.sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * share))] ?? 0)
const every = Object.values(took).flat()
for (const [kind, list] of [...Object.entries(took), ["all", every] as const]) console.log(`${kind}: ${list.length} pages, half within ${at(list, .5)} ms, 95% within ${at(list, .95)} ms`)
console.log("Errors:", Object.keys(wrong).length ? wrong : "none")
const pass = every.length > 0 && at(every, .95) < 1000 && !Object.keys(wrong).length
console.log(pass ? "Pass" : "Fail")
process.exit(pass ? 0 : 1)
export {}
