// Rehearses releases of the operator dashboard with its real image, database and compose file:
//   node tests/release/rehearse-dashboard.mjs <image>
// A first release, a second one, going back, and restoring a copy. Needs Docker only.
import { execFileSync } from "node:child_process"
import { randomBytes } from "node:crypto"
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { back, publish } from "../../deploy/release.mjs"
import { render } from "../../deploy/render.mjs"

const real = process.argv[2]
if (!real) throw new Error("which image?")
const folder = mkdtempSync(join(tmpdir(), "dashboard-")), file = join(folder, "compose.yml"), project = "dashboard-rehearsal"
const run = (command, args, env = {}) => execFileSync(command, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, ...env } }).trim()
const settings = { DATABASE_PASSWORD: randomBytes(16).toString("hex"), DASHBOARD_SECRET: randomBytes(32).toString("hex") }
const compose = (args, env = settings) => run("docker", ["compose", "-p", project, "-f", file, ...args], env)
const sql = (text) => compose(["exec", "-T", "database", "psql", "-U", "dashboard", "-d", "dashboard", "-Atc", text])
const dumps = () => compose(["exec", "-T", "backup", "ls", "/backups"]).split("\n").filter((name) => name.endsWith(".dump")).sort()
const say = (text) => console.log(`${new Date().toISOString().slice(11, 19)} ${text}`)
const must = (ok, text) => { if (!ok) throw new Error(`FAILED: ${text}`); say(`ok: ${text}`) }

/** Runs what Dokploy runs, then asks the dashboard itself which release it is. */
function release(copies) {
  writeFileSync(file, render("dashboard-staging", copies))
  compose(["up", "-d", "--wait", "--wait-timeout", "180"])
  return JSON.parse(compose(["exec", "-T", "dashboard", "node", "-e", "fetch('http://127.0.0.1:3000/healthz').then(r=>r.text()).then(t=>console.log(t))"])).release
}
const commit = (n) => String(n).repeat(40)
try {
  for (const n of [1, 2]) {
    writeFileSync(join(folder, "Dockerfile"), `FROM ${real}\nENV RELEASE=${commit(n)}\n`)
    run("docker", ["build", "-q", "-t", `${project}:${n}`, folder])
  }
  const one = publish({}, commit(1), `${project}:1`), two = publish(one, commit(2), `${project}:2`)

  writeFileSync(file, render("dashboard-staging", one))
  let refused = ""
  try { compose(["config", "-q"], { DATABASE_PASSWORD: "", DASHBOARD_SECRET: "" }) } catch (error) { refused = String(error.stderr) }
  must(/DATABASE_PASSWORD|DASHBOARD_SECRET/.test(refused), "a missing setting stops the release and names itself")

  must(release(one) === commit(1), "the first release makes its own tables and answers")
  const shops = sql("select count(*) from shops")
  must(Number(shops) > 0, `it copied the shop file as drafts (${shops})`)
  must(!run("docker", ["ps", "--filter", `label=com.docker.compose.project=${project}`, "--format", "{{.Ports}}"]).includes("->"), "nothing of it can be reached from outside the server")

  sql("create table rehearsal (word text); insert into rehearsal values ('before')")
  const earlier = dumps().length
  must(release(two) === commit(2), "the second release takes over")
  must(sql("select word from rehearsal") === "before", "the data is still there")
  must(dumps().length === earlier + 1, "the database was copied before the release")

  sql("update rehearsal set word = 'after'")
  must(release(back(two)) === commit(1), "going back runs the release before")

  // As in docs/runbooks/HOSTING.md. The copy to restore is the one made just before the second release.
  compose(["stop", "dashboard"])
  compose(["exec", "-T", "backup", "pg_restore", "--clean", "--if-exists", "--single-transaction", "-d", "dashboard", `/backups/${dumps()[earlier]}`])
  compose(["up", "-d", "--wait", "dashboard"])
  must(sql("select word from rehearsal") === "before" && sql("select count(*) from shops") === shops, "a copy can be put back")
  say("The dashboard's rehearsal passed.")
} catch (error) {
  console.error(error.stderr || error)
  try { console.error(compose(["ps", "-a"]), compose(["logs", "--tail", "40"])) } catch {}
  process.exitCode = 1
} finally {
  try { compose(["down", "-v", "--timeout", "5"]) } catch {}
}
