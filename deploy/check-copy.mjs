// Waits until the databases are copied for a release of the operator dashboard, while the old one still runs.
//   node deploy/check-copy.mjs <environment> <mark>      the mark is what "release.mjs copy" printed
// Anything but a clear yes stops the release, so the old dashboard stays.
import { pathToFileURL } from "node:url"
import { dashboards } from "./render.mjs"

/** What is wrong, or nothing when each database that is used was copied for this mark. */
export async function copied(url, mark, { get = fetch, pause = (ms) => new Promise((done) => setTimeout(done, ms)), tries = 120 } = {}) {
  let wrong = ""
  for (let n = 0; n < tries; n++) {
    if (n) await pause(5000)
    let says
    try { says = await (await get(url, { redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(20_000), headers: { "user-agent": "storefront-release-check" } })).json() } catch { wrong = "the dashboard didn't answer"; continue }
    // One from before this check can't tell. Its own file still makes the copy before the new one starts.
    if (says.ok && !says.copied) { console.log("The dashboard that runs now can't tell about copies yet, so this release makes them the old way."); return "" }
    const waiting = ["dashboard", ...(says.backend === "off" ? [] : ["backend"])].filter((name) => says.copied?.[name] !== mark)
    if (!waiting.length) return ""
    const failed = waiting.filter((name) => says.copied?.[name] === `failed ${mark}`)
    if (failed.length) return `the copy failed: ${failed.join(" and ")}`
    wrong = `no copy yet: ${waiting.join(" and ")}`
  }
  return wrong
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [environment, mark] = process.argv.slice(2), site = dashboards[environment]
  if (!site || !mark) throw new Error("which environment, and which mark?")
  // Without a public address there is nothing to ask, and no staff work in it yet.
  const wrong = site.open ? await copied(`https://${site.host}/healthz`, mark) : ""
  console.log(wrong ? `FAILED ${wrong}. The release stops here, and the old dashboard goes on.` : "pass  the databases are copied")
  if (wrong) process.exitCode = 1
}
