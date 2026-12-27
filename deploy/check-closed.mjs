// Is the shop hidden at its public address? node deploy/check-closed.mjs <address of a page of the shop>
// Used by "Switch the shop's path on or off". No answer, a refusal or a fault says nothing about it, so those fail too.
import { pathToFileURL } from "node:url"

/** What is wrong, or nothing when the website answered and it wasn't the shop. */
export async function seen(url, { get = fetch, pause = (ms) => new Promise((done) => setTimeout(done, ms)) } = {}) {
  let wrong = ""
  for (let n = 0; n < 3; n++) {
    if (n) await pause(10_000)
    try {
      const r = await get(url, { redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(20_000), headers: { "user-agent": "storefront-release-check" } }), body = await r.text()
      // Only the shop's pages load files from _next.
      if (body.includes("_next/static")) return "the shop is there for everybody"
      if (r.status < 500 && ![401, 403, 429].includes(r.status)) return ""
      wrong = `the website answered ${r.status}, which says nothing about the shop`
    } catch { wrong = "no answer, which says nothing about the shop" }
  }
  return wrong
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const wrong = await seen(process.argv[2])
  console.log(wrong ? `FAILED ${wrong}` : "pass  nobody else sees the shop")
  if (wrong) process.exitCode = 1
}
