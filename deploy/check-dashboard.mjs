// Reads the running operator dashboard from outside, after a release. It never signs in.
//   node deploy/check-dashboard.mjs <environment> <commit>
// While the dashboard has no public address there is nothing to read, and it says so.
import { pathToFileURL } from "node:url"
import { dashboards } from "./render.mjs"

/** Whether this answer of /healthz comes from that release. Its "copied" names the next release before that one runs. */
export const runs = ({ status, body }, commit) => { try { const { ok, release } = JSON.parse(body); return status === 200 && ok === true && release === commit } catch { return false } }

async function check() {
  const [environment, commit] = process.argv.slice(2), site = dashboards[environment]
  if (!site) throw new Error("which environment?")
  if (!site.open) return console.log("It has no public address yet: look in Dokploy, where storefront-dashboard must be healthy.")
  const read = async (path) => { try { const r = await fetch(`https://${site.host}${path}`, { redirect: "manual", signal: AbortSignal.timeout(20_000), headers: { "user-agent": "storefront-release-check" } }); return { status: r.status, to: r.headers.get("location") ?? "", body: await r.text() } } catch (error) { return { status: 0, to: "", body: String(error?.cause?.code ?? error) } } }
  const say = (ok, what, more) => { console.log(`${ok ? "pass" : "FAIL"}  ${what}${ok ? "" : `: ${more}`}`); if (!ok) process.exitCode = 1; return ok }

  let last
  for (const until = Date.now() + 600_000; Date.now() < until; await new Promise((done) => setTimeout(done, 5000))) {
    last = await read("/healthz")
    if (runs(last, commit)) break
  }
  if (say(runs(last, commit), `the dashboard runs ${commit?.slice(0, 7)}`, `${last?.status} ${last?.body.slice(0, 200)}`)) {
    const door = await read("/admin/login"), settings = await read("/published"), orders = await read("/api/shops")
    say(door.status === 200, "the sign-in page opens", door.status)
    say(settings.status !== 200 && settings.status !== 0, "nobody reads the shops' settings without the key", settings.status)
    say(orders.status === 401 || orders.status === 403, "nobody reads the shops without signing in", orders.status)
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await check()
