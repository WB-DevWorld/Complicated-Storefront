// Rehearses releases of the operator dashboard with its real image, database and compose file:
//   node tests/release/rehearse-dashboard.mjs <image>
// A first release, one whose copy of the database fails, a second one, going back, restoring a copy, restoring one shop only, and the back end beside it:
// absent, broken, switched on, away, and off again. Then the copies kept elsewhere, with a bucket that is away.
// Needs Docker only.
import { execFileSync } from "node:child_process"
import { randomBytes, randomUUID } from "node:crypto"
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { copied } from "../../deploy/check-copy.mjs"
import { back, copyFirst, publish } from "../../deploy/release.mjs"
import { elsewhere, render } from "../../deploy/render.mjs"

const real = process.argv[2]
if (!real) throw new Error("which image?")
const folder = mkdtempSync(join(tmpdir(), "dashboard-")), file = join(folder, "compose.yml"), project = "dashboard-rehearsal"
const run = (command, args, env = {}) => execFileSync(command, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, ...env } }).trim()
const settings = { DATABASE_PASSWORD: randomBytes(16).toString("hex"), DASHBOARD_SECRET: randomBytes(32).toString("hex"), SETTINGS_KEY: randomBytes(32).toString("hex") }
const compose = (args, env = settings) => run("docker", ["compose", "-p", project, "-f", file, ...args], env)
const sql = (text) => compose(["exec", "-T", "database", "psql", "-U", "dashboard", "-d", "dashboard", "-Atc", text])
const dumps = () => compose(["exec", "-T", "backup", "ls", "/backups"]).split("\n").filter((name) => /^dashboard-.*\.dump$/.test(name)).sort()
const say = (text) => console.log(`${new Date().toISOString().slice(11, 19)} ${text}`)
const must = (ok, text) => { if (!ok) throw new Error(`FAILED: ${text}`); say(`ok: ${text}`) }

const health = () => compose(["exec", "-T", "storefront-dashboard", "node", "-e", "fetch('http://127.0.0.1:3000/healthz').then(r=>r.text()).then(t=>console.log(t))"])
/** The first step of a release, as release-dashboard.yml does it: only the copies. Says what check-copy.mjs says. */
let marks = 0
async function first(copies, to) {
  const mark = `${to}-${++marks}`, step = copyFirst(copies, readFileSync(file, "utf8"), mark)
  writeFileSync(file, step.text)
  // Compose itself complains about a copy that fails. The workflow never sees that, only what the dashboard says.
  try { compose(["up", "-d"]) } catch (error) { if (!/backup.* is unhealthy/.test(String(error.stderr))) throw error }
  return { copies: step.copies, wrong: await copied("", mark, { get: async () => new Response(health()), pause: () => new Promise((done) => setTimeout(done, 1000)), tries: 60 }) }
}
/** The container that serves, and since when: the same words mean that nobody stopped it. */
const serving = () => run("docker", ["inspect", "--format", "{{.Id}} {{.State.StartedAt}} {{.State.Running}}", compose(["ps", "-aq", "storefront-dashboard"])])
/** Runs what Dokploy runs, then asks the dashboard itself which release it is. */
function release(copies) {
  writeFileSync(file, render("dashboard-staging", copies))
  compose(["up", "-d", "--wait", "--wait-timeout", "180"])
  return JSON.parse(health()).release
}
/** What the dashboard tells the shop about every draft, by the shop's short name. */
const drafts = () => Object.fromEntries(JSON.parse(compose(["exec", "-T", "storefront-dashboard", "node", "-e", "fetch('http://127.0.0.1:3000/published',{headers:{authorization:'Bearer '+process.env.SETTINGS_KEY}}).then(r=>r.text()).then(t=>console.log(t))"])).drafts.map((d) => [d.id, JSON.stringify(d)]))
/** Asks from another container on the network that the server's teams share, as the shops do. */
const shared = "dokploy-network", ask = (script) => run("docker", ["run", "--rm", "--network", shared, "-e", `KEY=${settings.SETTINGS_KEY}`, "--entrypoint", "node", real, "-e", script])
let made = false
const commit = (n) => String(n).repeat(40)
try {
  try { run("docker", ["network", "inspect", shared]) } catch { run("docker", ["network", "create", shared]); made = true }
  for (const n of [1, 2]) {
    writeFileSync(join(folder, "Dockerfile"), `FROM ${real}\nENV RELEASE=${commit(n)}\n`)
    run("docker", ["build", "-q", "-t", `${project}:${n}`, folder])
  }
  const one = publish({}, commit(1), `${project}:1`)

  writeFileSync(file, render("dashboard-staging", one))
  let refused = ""
  try { compose(["config", "-q"], { DATABASE_PASSWORD: "", DASHBOARD_SECRET: "" }) } catch (error) { refused = String(error.stderr) }
  must(/DATABASE_PASSWORD|DASHBOARD_SECRET/.test(refused), "a missing setting stops the release and names itself")

  must(release(one) === commit(1), "the first release makes its own tables and answers")
  const shops = sql("select count(*) from shops")
  must(Number(shops) === JSON.parse(readFileSync(new URL("../../config/cetech-staging.json", import.meta.url))).length, `it copied every shop of the file as a draft (${shops})`)
  must(!run("docker", ["ps", "--filter", `label=com.docker.compose.project=${project}`, "--format", "{{.Ports}}"]).includes("->"), "nothing of it can be reached from outside the server")
  must(ask("fetch('http://storefront-dashboard:3000/published',{headers:{authorization:'Bearer '+process.env.KEY}}).then(r=>console.log(r.status))") === "200", "the shops reach it by its own name")
  must(ask("fetch('http://storefront-dashboard:3000/published').then(r=>console.log(r.status))") !== "200", "nobody reads the settings without the key")
  must(/timeout=95/.test(ask("require('http').get({host:'storefront-dashboard',port:3000,path:'/healthz',agent:new (require('http').Agent)({keepAlive:true})},(r)=>{console.log(r.headers['keep-alive']);process.exit()})")), "it keeps a quiet connection longer than the router's 90 seconds, or a form could be lost")
  must(ask("require('dns').lookup('storefront-dashboard-database',(e)=>console.log(e?'unknown':'found'))") === "unknown", "the other teams' containers don't see its database")

  // The name is put together in the command, so it can only reach the log as part of the refused row. Postgres logs to stderr.
  try { sql("create table refused (name text, paid int not null); insert into refused values ('Ama' || ' Example', null)") } catch {}
  const said = run("sh", ["-c", `docker compose -p ${project} -f ${file} logs database 2>&1`], settings)
  must(said.includes('null value in column "paid"') && !said.includes("Ama Example"), "the database's own log names a refused save, and not what was in it")

  sql("create table rehearsal (word text); insert into rehearsal values ('before')")
  const earlier = dumps().length
  // As with a full disk: nothing can be written beside the copies.
  const before = serving()
  compose(["exec", "-T", "backup", "chmod", "555", "/backups"])
  const failed = await first(one, commit(2))
  must(/copy failed: dashboard/.test(failed.wrong), "a copy that fails stops the release")
  must(serving() === before && JSON.parse(health()).release === commit(1), "and the old dashboard was never stopped")
  compose(["exec", "-T", "backup", "chmod", "755", "/backups"]); compose(["exec", "-T", "backup", "touch", "/backups/dashboard-stopped.part"])
  const ready = await first(failed.copies, commit(2))
  must(ready.wrong === "" && serving() === before && dumps().length === earlier + 1, "repaired, the copy is made while the old dashboard runs")
  must(!compose(["exec", "-T", "backup", "ls", "/backups"]).includes(".part"), "the half of a copy that was stopped is gone")
  const two = publish(ready.copies, commit(2), `${project}:2`)
  must(release(two) === commit(2), "the second release takes over")
  must(sql("select word from rehearsal") === "before", "the data is still there")
  must(dumps().length === earlier + 1, "the database was copied once, before the release")

  sql("update rehearsal set word = 'after'")
  must(release(back(two)) === commit(1), "going back runs the release before")

  // As in docs/runbooks/HOSTING.md. The copy to restore is the one made just before the second release.
  compose(["stop", "storefront-dashboard"])
  sql("create table made_since (id int)")
  const good = `/backups/${dumps()[earlier]}`, fill = (copy) => compose(["exec", "-T", "-e", "PGOPTIONS=-c log_min_messages=fatal", "backup", "pg_restore", "--exit-on-error", "-d", "restored", copy])
  compose(["exec", "-T", "backup", "sh", "-c", `head -c $(($(wc -c < ${good}) / 2)) ${good} > /backups/cut.half`])
  compose(["exec", "-T", "backup", "createdb", "restored"])
  let stopped = false; try { fill("/backups/cut.half") } catch { stopped = true }
  must(stopped && sql("select word from rehearsal") === "after", "a damaged copy is refused, and the database in use is untouched")
  compose(["exec", "-T", "backup", "dropdb", "restored"]); compose(["exec", "-T", "backup", "createdb", "restored"]); fill(good)
  compose(["exec", "-T", "backup", "psql", "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-c", "alter database dashboard rename to before_restore", "-c", "alter database restored rename to dashboard"])
  compose(["up", "-d", "--wait", "storefront-dashboard"])
  must(sql("select word from rehearsal") === "before" && sql("select count(*) from shops") === shops, "a copy can be put back")
  // A table left behind would stop the release that makes it, the next time it starts.
  must(sql("select to_regclass('made_since') is null") === "t", "nothing made after the copy is left behind")
  must(compose(["exec", "-T", "backup", "psql", "-d", "before_restore", "-Atc", "select word from rehearsal"]) === "after", "what was there before can still be looked up")
  compose(["exec", "-T", "backup", "dropdb", "before_restore"])
  must(release(publish(back(two), commit(2), `${project}:2`)) === commit(2), "the newer release starts again after it")
  must(release(back(two)) === commit(1), "and going back still works")

  // One shop from a copy, as in docs/runbooks/HOSTING.md, while the dashboard runs and another shop goes on changing.
  // The second one of the file has menus of its own.
  const [[next, other], [shop, mine]] = sql("select key, id from shops order by id limit 2").split("\n").map((l) => l.split("|"))
  const person = sql("insert into staff (name, person) values ('Rehearsal', 'rehearsal') returning id").split("\n")[0]
  sql(`insert into staff_shops (_order, _parent_id, id, shop_id) values (1, ${person}, 'rehearsal', ${mine})`)
  sql(`insert into picture_files (hash, data) values ('${"a".repeat(64)}', 'eA==')`)
  sql(`insert into pictures (shop_id, hash, width, height) values (${mine}, '${"a".repeat(64)}', 1, 1)`)
  sql(`update shops set look_logo_id = (select max(id) from pictures) where id = ${mine}`)
  sql(`update shops set changed_by_id = ${person} where id = ${mine}`)
  const topic = sql(`insert into topics (name, shop_id) values ('rehearsal', ${mine}) returning id`).split("\n")[0]
  sql(`insert into topics_locales (title, _locale, _parent_id) values ('Rehearsal', 'en', ${topic})`)
  sql(`insert into shop_access (shop_id, found) values (${mine}, true) on conflict (shop_id) do update set found = true`)
  const count = () => sql(`select (select count(*) from menus where shop_id = ${mine}), (select count(*) from _menus_v v join menus m on m.id = v.parent_id where m.shop_id = ${mine}), (select count(*) from topics where shop_id = ${mine}), (select count(*) from shop_access where shop_id = ${mine}), (select count(*) from _shops_v where parent_id = ${mine}), (select count(*) from _pages_v v join pages p on p.id = v.parent_id where p.shop_id = ${mine}), (select count(*) from pages where shop_id = ${mine}), (select count(*) from pictures where shop_id = ${mine})`)
  const was = drafts(), rows = count()
  compose(["exec", "-T", "backup", "pg_dump", "-Fc", "-f", "/backups/good.dump"])
  sql(`update shops set name = 'Spoiled' where id = ${mine}; update _shops_v set version_name = 'Spoiled' where parent_id = ${mine}; delete from shops_selling_languages where parent_id = ${mine}; delete from _pages_v where version_shop_id = ${mine}; delete from pages where shop_id = ${mine}; delete from _menus_v where version_shop_id = ${mine}; delete from menus where shop_id = ${mine}; delete from topics where shop_id = ${mine}; delete from shop_access where shop_id = ${mine}; insert into shop_access (shop_id, found) values (${mine}, false); delete from pictures where shop_id = ${mine}; delete from picture_files`)
  sql(`update shops set name = 'Changed since' where id = ${other}; update _shops_v set version_name = 'Changed since' where parent_id = ${other}`)
  const now = drafts()
  must(now[shop] !== was[shop] && now[next] !== was[next], "one shop is spoiled, and another has changed since the copy")
  const restore = (shop) => execFileSync("docker", ["compose", "-p", project, "-f", file, "exec", "-T", "-u", "postgres", "database", "psql", "-U", "dashboard", "-d", "dashboard", "-v", "ON_ERROR_STOP=1", "-v", `shop=${shop}`], { input: readFileSync(new URL("../../deploy/restore-shop.sql", import.meta.url)), encoding: "utf8", env: { ...process.env, ...settings }, stdio: ["pipe", "pipe", "pipe"] })
  compose(["exec", "-T", "backup", "createdb", "earlier"]); compose(["exec", "-T", "-e", "PGOPTIONS=-c log_min_messages=fatal", "backup", "pg_restore", "--exit-on-error", "-d", "earlier", "/backups/good.dump"])
  let no = ""; try { restore("nobody") } catch (error) { no = String(error.stderr) }
  must(/the copy has no shop "nobody"/.test(no) && drafts()[shop] === now[shop], "a wrong name changes nothing")
  restore(shop)
  const after = drafts()
  must(after[shop] === was[shop], "the spoiled shop is back as it was, by what the dashboard tells the shop")
  must(count() === rows, `with its pages, menus, topics, pictures, rules and histories (${rows})`)
  must(Object.keys(now).every((k) => k === shop || after[k] === now[k]), "every other shop stayed as it is now")
  must(sql(`select count(*) from staff_shops where shop_id = ${mine}`) === "1", "its staff still have it")
  sql(`update shops set name = 'Again' where id = ${mine}`); sql("delete from staff"); restore(shop)
  must(drafts()[shop] === was[shop], "again, after a colleague it names has left")
  compose(["exec", "-T", "backup", "dropdb", "earlier"])

  // The back end, as in docs/runbooks/HOSTING.md. Dokploy doesn't wait for health, so neither does this.
  const inside = (service, args, env) => compose(["exec", "-T", service, ...args], env)
  const until = async (what, text) => { for (let i = 0; i < 90; i++) { try { if (await what()) return say(`ok: ${text}`) } catch {} await new Promise((r) => setTimeout(r, 1000)) } throw new Error(`FAILED: ${text}`) }
  const web = (path, body) => inside("storefront-dashboard", ["node", "-e", `fetch('http://127.0.0.1:3000${path}',{headers:{authorization:'Bearer '+process.env.SETTINGS_KEY,'content-type':'application/json'}${body ? `,method:'POST',body:${JSON.stringify(JSON.stringify(body))}` : ""}}).then(async r=>console.log(r.status))`])
  const answers = () => web("/healthz") === "200", running = () => compose(["ps", "--services"]).split("\n")
  const send = (visits) => web("/totals", { batch: randomUUID(), totals: [{ shop, day: new Date().toISOString().slice(0, 10), country: null, steps: { visit: visits }, sources: {}, emptyFor: {} }] })
  const start = async (more, text) => { Object.assign(settings, more); compose(["up", "-d"]); await until(answers, text) }
  must(!running().some((s) => s.includes("backend")), "without its setting there is no back end")
  must(send(2) === "204" && sql("select sum(count) from total_rows") === "2", "and the dashboard counts by itself")

  await start({ COMPOSE_PROFILES: "backend", BACKEND_URL: "http://storefront-backend:3300", BACKEND_KEY: randomBytes(32).toString("hex") }, "with a back end that can't start, because its password is missing, the dashboard starts and answers")
  must(send(1) === "500", "it tells the shop to keep its numbers")
  await until(() => /Set BACKEND_DATABASE_PASSWORD/.test(compose(["logs", "backend-database"])), "and the log says what is missing")

  await start({ BACKEND_DATABASE_PASSWORD: randomBytes(16).toString("hex") }, "with the password the dashboard starts again")
  const there = (text) => inside("database", ["psql", "-U", "dashboard", "-d", "backend", "-Atc", text])
  await until(() => there("select sum(count) from measuring.totals") === "2", "the back end makes its own tables, and gets what the dashboard had counted")
  must(send(3) === "204" && there("select sum(count) from measuring.totals") === "5" && sql("select sum(count) from total_rows") === "2", "now it counts, and the dashboard doesn't")
  const login = (database) => { try { return run("docker", ["compose", "-p", project, "-f", file, "exec", "-T", "-e", `PGPASSWORD=${settings.BACKEND_DATABASE_PASSWORD}`, "database", "psql", "-h", "storefront-dashboard-database", "-U", "backend", "-d", database, "-Atc", "select rolsuper from pg_roles where rolname = current_user"], settings) } catch (error) { return String(error.stderr) } }
  must(login("backend") === "f" && /permission denied for database/.test(login("dashboard")), "its login is no superuser and can't open the dashboard's database")
  must(ask("fetch('http://storefront-backend:3300/healthz').then(()=>console.log('found'),()=>console.log('unknown'))") === "unknown", "the other teams' containers can't reach it")
  const copies = () => inside("backup", ["ls", "/backups"]).split("\n").filter((name) => /^backend-.*\.dump$/.test(name)).sort()
  await until(() => copies().length > 0, "its database is copied")
  const copied = copies().length; compose(["up", "-d", "--force-recreate", "backend-backup"])
  await until(() => copies().length > copied, "and once more when a release comes")
  inside("backup", ["createdb", "tried"]); inside("backup", ["pg_restore", "--exit-on-error", "-d", "tried", `/backups/${copies().at(-1)}`])
  must(inside("backup", ["psql", "-d", "tried", "-Atc", "select sum(count) from measuring.totals"]) === "5", "that copy can be put back")
  inside("backup", ["dropdb", "tried"])
  const since = serving(), again = () => first(back(two), commit(2))
  inside("backup", ["mkdir", "/backups/backend.part"])
  must(/copy failed: backend$/.test((await again()).wrong) && serving() === since, "a copy of the back end's database that fails stops the release too, and nothing was stopped")
  inside("backup", ["rmdir", "/backups/backend.part"])
  must((await again()).wrong === "" && serving() === since, "repaired, both are copied")
  say(`the back end uses ${run("docker", ["stats", "--no-stream", "--format", "{{.MemUsage}}", compose(["ps", "-q", "storefront-backend"])])}`)

  compose(["stop", "storefront-backend"])
  compose(["restart", "storefront-dashboard"]); await until(answers, "while it is away the dashboard starts and answers")
  must(send(1) === "500", "and the shop keeps its numbers")
  compose(["start", "storefront-backend"]); await until(() => send(1) === "204", "when it is back, they arrive")

  await start({ BACKEND_URL: "", BACKEND_KEY: "" }, "switched off, the dashboard answers")
  must(send(4) === "204" && sql("select sum(count) from total_rows") === "6", "and counts by itself again")

  // The copies kept elsewhere (docs/operations/RECOVERY.md). That they arrive and come back is tried in recovery/.
  must(!running().includes("elsewhere"), "without its setting nothing is sent to another provider")
  const COPIES_TO = run("docker", ["run", "--rm", elsewhere, "node", "-e", "import('age-encryption').then(async a=>console.log(await a.identityToRecipient(await a.generateIdentity())))"])
  await start({ COMPOSE_PROFILES: "backend,elsewhere", COPIES_TO, COPIES_ENDPOINT: "https://bucket.invalid", COPIES_BUCKET: "b", COPIES_REGION: "r", COPIES_KEY_ID: "i", COPIES_KEY: "k" }, "with a bucket that can't be reached the dashboard answers")
  await until(() => /"copy_failed"/.test(compose(["logs", "elsewhere"])), "the log says that the copy didn't leave")
  const steady = serving()
  must((await again()).wrong === "" && serving() === steady, "and a release copies the databases as before")

  say("The dashboard's rehearsal passed.")
} catch (error) {
  console.error(error.stderr || error)
  try { console.error(compose(["ps", "-a"]), compose(["logs", "--tail", "40"])) } catch {}
  process.exitCode = 1
} finally {
  try { compose(["down", "-v", "--timeout", "5"]) } catch {}
  if (made) try { run("docker", ["network", "rm", shared]) } catch {}
}
