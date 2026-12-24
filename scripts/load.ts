// Many people browsing a shop at once. It only reads pages, and asks for no pictures.
//
//   node scripts/load.ts https://example.com/shop/gh/en              50 people for a minute
//   node scripts/load.ts https://example.com/shop/gh/en 10,25,50 60  three rounds of a minute, two minutes apart
//
// One person opens a page every 5 seconds or slower. It stops by itself, all rounds, when more than 1 in
// 100 requests fails, or more than 1 in 20 pages takes over 3 seconds: Medusa's team set these limits,
// because the shop's questions go to their server.
// With EDGE_KEY it asks the server of a shop under a path of another website directly, as before an opening:
//   EDGE_KEY=… node scripts/load.ts https://<hosting name>/shop/gh/en
//
// Pass mark (docs/plan/PASS-MARKS.md): 95% of pages in under a second, and no errors. Times include
// the network between this computer and the shop. Ask whoever runs the shop before pointing it at one.
const [address, rounds = "50", seconds = "60"] = process.argv.slice(2)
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
console.log(`${rounds} people, ${seconds} s. Addresses found: ${names.map((k) => `${k} ${kinds[k]!.length}`).join(", ")}`)

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const at = (list: number[], share: number) => Math.round(list.sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * share))] ?? 0)

/** One round. Gives whether it passed, or ends the whole test when a limit is reached. */
async function round(people: number) {
  const took: Record<string, number[]> = {}, wrong: Record<string, number> = {}, end = Date.now() + Number(seconds) * 1000
  let asked = 0, failed = 0, slow = 0
  const report = () => {
    const every = Object.values(took).flat()
    for (const [kind, list] of [...Object.entries(took), ["all", every] as const]) console.log(`${kind}: ${list.length} pages, half within ${at(list, .5)} ms, 95% within ${at(list, .95)} ms`)
    console.log("Errors:", Object.keys(wrong).length ? wrong : "none")
    return every.length > 0 && at(every, .95) < 1000 && !failed
  }
  const limits = () => {
    const why = failed / asked > .01 ? `${failed} of ${asked} requests failed` : asked >= 20 && slow / asked > .05 ? `${slow} of ${asked} pages took over 3 seconds` : ""
    if (!why) return
    report(); console.log(`Stopped: ${why}. Don't start it again without asking.`); process.exit(1)
  }
  console.log(`\n${people} people`)
  await Promise.all(Array.from({ length: people }, async () => {
    await wait(Math.random() * 5000)
    while (Date.now() < end) {
      const kind = pick(names), began = performance.now()
      let fault = ""
      try {
        const answer = await fetch(pick(kinds[kind]!), { headers, redirect: "manual", signal: AbortSignal.timeout(10_000) }); await answer.text()
        if (answer.status !== 200) fault = `${kind} answered ${answer.status}`
      } catch (e) { fault = `${kind}: ${(e as Error).name}` }
      const ms = performance.now() - began
      ;(took[kind] ??= []).push(ms); asked++
      if (fault) { wrong[fault] = (wrong[fault] ?? 0) + 1; failed++ }
      if (ms > 3000) slow++
      limits()
      await wait(5000 + Math.random() * 3000) // reading
    }
  }))
  return report()
}

let pass = true
for (const [i, people] of rounds.split(",").map(Number).entries()) {
  if (i) await wait(120_000)
  pass = (await round(people)) && pass
}
console.log(pass ? "Pass" : "Fail")
process.exit(pass ? 0 : 1)
export {}
