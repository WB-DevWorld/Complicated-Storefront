// Tries the copies with a real Postgres and a real bucket (SeaweedFS), on throwaway containers:
//   node recovery/try-copies.mjs <image> [the major version of Postgres in it, 16 when left out]
// Needs Docker, and the packages of recovery/copies.
import { execFileSync } from "node:child_process"
import { mkdtempSync, readFileSync, writeFileSync, chmodSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { bucket } from "./copies/bucket.mjs"
import { copies } from "./copies/fetch.mjs"

const image = process.argv[2], postgres = `postgres:${process.argv[3] ?? 16}-bookworm`
if (!image) throw new Error("which image?")
const { generateIdentity, identityToRecipient } = await import(new URL("./copies/node_modules/age-encryption/dist/index.js", import.meta.url))
const net = "copies-try", folder = mkdtempSync(join(tmpdir(), "copies-")), made = []
const docker = (...args) => execFileSync("docker", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim()
const start = (name, ...args) => { made.push(name); return docker("run", "-d", "--name", name, "--network", net, ...args) }
const say = (text) => console.log(`${new Date().toISOString().slice(11, 19)} ${text}`)
const must = (ok, text) => { if (!ok) throw new Error(`FAILED: ${text}`); say(`ok: ${text}`) }
const until = async (what, text, tries = 90) => { for (let i = 0; i < tries; i++) { try { if (await what()) return say(`ok: ${text}`) } catch {} await new Promise((r) => setTimeout(r, 1000)) } throw new Error(`FAILED: ${text}`) }
const sql = (text, database = "dashboard", box = "copies-pg") => docker("exec", box, "psql", "-U", "dashboard", "-d", database, "-v", "ON_ERROR_STOP=1", "-Atc", text)
const log = () => docker("logs", "copies-keep").split("\n").filter((l) => l.startsWith("{")).map((l) => JSON.parse(l))

try {
  docker("network", "create", net)
  const [identity, stranger] = [await generateIdentity(), await generateIdentity()], key = join(folder, "key.txt"), other = join(folder, "other.txt")
  writeFileSync(key, `# created for a try\n${identity}\n`); writeFileSync(other, `${stranger}\n`); chmodSync(folder, 0o755); chmodSync(key, 0o644); chmodSync(other, 0o644)
  // Two keys, as the owner would make them: the server's may write, and the owner's may read.
  const s3 = join(folder, "s3.json")
  writeFileSync(s3, JSON.stringify({ identities: [{ name: "server", credentials: [{ accessKey: "server", secretKey: "server-secret" }], actions: ["Write:copies"] }, { name: "owner", credentials: [{ accessKey: "owner", secretKey: "owner-secret" }], actions: ["Read:copies", "List:copies", "Admin"] }] }))
  start("copies-bucket", "-p", "127.0.0.1:18333:8333", "-v", `${s3}:/s3.json:ro`, "chrislusf/seaweedfs", "server", "-s3", "-s3.config=/s3.json", "-dir=/data", "-master.volumeSizeLimitMB=64")
  const access = (id) => ({ endpoint: "http://127.0.0.1:18333", name: "copies", region: "us-east-1", id, key: `${id}-secret` })
  await until(async () => { try { docker("exec", "copies-bucket", "sh", "-c", "echo 's3.bucket.create -name copies' | weed shell") } catch {} await bucket(access("owner")).list(""); return true }, "a bucket")
  start("copies-pg", "-e", "POSTGRES_USER=dashboard", "-e", "POSTGRES_PASSWORD=secret", postgres)
  await until(() => docker("exec", "copies-pg", "pg_isready", "-h", "127.0.0.1", "-U", "dashboard"), "a database")
  sql("create table shops (id int, name text, picture bytea); insert into shops select n, 'Shop ' || n, decode(repeat(md5(n::text), 2000), 'hex') from generate_series(1, 500) n")
  // As the back end does: a login of its own, a role for each area, and rows that only the right one sees.
  sql("create role backend login createrole; create role sales"); sql("create database backend owner backend")
  sql("create schema sales; create table sales.orders (id int, business int); insert into sales.orders select n, n % 3 from generate_series(1, 1000) n; alter table sales.orders enable row level security; create policy own on sales.orders to sales using (business = 1); grant usage on schema sales to sales; grant select on sales.orders to sales", "backend")

  // Files that no database holds. The copy reads them and can't change them.
  const files = (box, ...command) => docker("run", "--rm", "--user", "0", "-v", `${net}-files:/files`, ...box, postgres, "sh", "-ec", ...command)
  files([], "mkdir -p '/files/big ones' && echo first > '/files/big ones/pic ture.txt' && chown -R 1000:1000 /files")

  const setting = (id, more = {}) => Object.entries({ PGHOST: "copies-pg", PGUSER: "dashboard", PGPASSWORD: "secret", PGDATABASE: "dashboard", COPIES_ENDPOINT: "http://copies-bucket:8333", COPIES_BUCKET: "copies", COPIES_REGION: "us-east-1", COPIES_KEY_ID: id, COPIES_KEY: `${id}-secret`, COPIES_NAME: "try/dashboard", ...more }).flatMap(([k, v]) => ["-e", `${k}=${v}`])
  const odd = `it's $HOME "and" back\\slash`
  start("copies-keep", "--cap-drop", "ALL", "--security-opt", "no-new-privileges:true", "-v", `${net}-files:/pictures:ro`, ...setting("server", { DATABASES: "dashboard backend? absent?", FOLDERS: "pictures=/pictures", COPIES_TO: await identityToRecipient(identity), COPIES_MINUTES: "0.1", KEEP_SETTINGS_KEY: odd }), image)
  await until(() => log().some((l) => l.event === "copy_sent"), "the first copy is sent", 45)
  must(log()[0].proven === true, "and it was restored once before it went, every row counted")
  must(log()[0].missing.join() === "absent", "a database that isn't made yet is named in the log")
  const store = bucket(access("owner")), first = await copies(store, "try/dashboard")
  must(first.length === 1, "it is complete in the bucket")
  must((await store.list("")).filter((p) => p.endsWith("note.json.age")).map((p) => p.split("/")[0]).sort().join() === "daily,monthly,recent", "it is the first of this day and month too")
  let no = ""; try { await bucket(access("server")).list("") } catch (e) { no = e.message }
  must(/403/.test(no), "the server's own key can't look into the bucket")
  no = ""; try { await bucket(access("server")).get(`${first[0].path}note.json.age`) } catch (e) { no = e.message }
  must(/403/.test(no), "nor read what it sent")

  const bring = (keyFile, to, wanted = "newest") => docker("run", "--rm", "--network", net, "-v", `${keyFile}:/key.txt:ro`, "-v", `${net}-${to}:/work`, ...setting("owner"), image, "node", "fetch.mjs", "fetch", "try/dashboard", wanted, "/work/copy")
  no = ""; try { bring(other, "no") } catch (e) { no = String(e.stderr) }
  must(/no identity matched/i.test(no), "another private key doesn't open it")

  // Postgres tidies up by itself for a moment after a change, which can cause one more copy.
  const sent = () => log().filter((l) => l.event === "copy_sent").length
  let had = sent(), quiet = Date.now()
  await until(() => { if (sent() !== had) { had = sent(); quiet = Date.now() } return Date.now() - quiet > 15_000 }, "without a change nothing is sent", 60)
  sql("insert into shops values (501, 'Newest', null)")
  await until(() => sent() > had, "a change is copied at the next look")
  must(log().at(-1).proven === false && (await store.list("daily/")).filter((p) => p.endsWith("note.json.age")).length === 1, "the day keeps one")

  had = sent(); files([], "echo second > /files/new.txt")
  await until(() => sent() > had, "so is a new file, although no database changed")

  // Mistakes that must not look like good copies.
  const wrong = (text, more) => { try { docker("rm", "-f", "copies-wrong") } catch {} start("copies-wrong", ...setting("server", { COPIES_TO: "age1", COPIES_NAME: "try/wrong", ...more }), image); return until(() => docker("logs", "copies-wrong").includes(text), `it says "${text}"`, 20) }
  await wrong("there is no database dashbord", { DATABASES: "dashbord backend?" })
  await wrong("COPIES_SPACE allows 5 MB", { DATABASES: "dashboard", COPIES_SPACE: "5" })
  await wrong("the folder pictures can't be read: ENOENT", { FOLDERS: "pictures=/nowhere" })
  sql("alter database backend rename to moved")
  await until(() => log().at(-1).reason === "there is no database backend", "a database that was there and is gone is a fault, although it might not have been made yet", 30)
  sql("alter database moved rename to backend")
  must((await store.list("")).every((p) => !p.includes("try/wrong")), "and nothing of it was sent")
  // A service without a database, such as the shop: its files and its typed settings only.
  start("copies-shop", "-v", `${net}-files:/marks:ro`, ...setting("server", { PGHOST: "", DATABASES: "", FOLDERS: "marks=/marks", COPIES_TO: await identityToRecipient(identity), COPIES_NAME: "try/shop", KEEP_SESSION_SECRET: "x" }), image)
  await until(() => docker("logs", "copies-shop").includes('"event":"copy_sent"'), "a service without a database is copied too", 30)
  must((await store.list("recent/try/shop/")).map((p) => p.split("/").at(-1)).sort().join() === "marks.tar.age,note.json.age,settings.env.age", "with its files and its settings, and nothing of a database")

  // The whole server is gone. Nothing of it is used from here on.
  docker("rm", "-f", "-v", "copies-pg", "copies-keep")
  bring(key, "yes")
  start("copies-new", "-e", "POSTGRES_USER=dashboard", "-e", "POSTGRES_PASSWORD=other", "-v", `${net}-yes:/copy:ro`, postgres)
  await until(() => docker("exec", "copies-new", "pg_isready", "-h", "127.0.0.1", "-U", "dashboard"), "a new, empty database")
  no = ""; docker("exec", "copies-new", "createdb", "-U", "dashboard", "without"); try { docker("exec", "copies-new", "pg_restore", "--exit-on-error", "-U", "dashboard", "-d", "without", "/copy/copy/backend.dump") } catch (e) { no = String(e.stderr) }
  must(/role "\w+" does not exist/.test(no), "without the roles the dump of the back end can't be restored")
  docker("exec", "copies-new", "sh", "-c", "psql -q -U dashboard -f /copy/copy/roles.sql && createdb -U dashboard -O backend backend && pg_restore --exit-on-error -U dashboard -d backend /copy/copy/backend.dump && pg_restore --exit-on-error -U dashboard -d dashboard /copy/copy/dashboard.dump")
  must(sql("select count(*), max(name) filter (where id = 501) from shops", "dashboard", "copies-new") === "501|Newest", "with them everything is back, the newest change too")
  must(sql("set role sales; select count(*) from sales.orders", "backend", "copies-new").endsWith("334"), "and a role still sees only its own rows")
  must(files(["-v", `${net}-yes:/copy:ro`], "rm -rf /files/* && tar -xpf /copy/copy/pictures.tar -C /files && cat '/files/big ones/pic ture.txt' /files/new.txt && stat -c %u /files/new.txt '/files/big ones/pic ture.txt'") === "first\nsecond\n0\n1000", "the files are back, with their owners")
  const check = () => docker("run", "--rm", "--network", net, "-v", `${net}-yes:/copy:ro`, "-e", "PGHOST=copies-new", "-e", "PGUSER=dashboard", "-e", "PGPASSWORD=other", image, "node", "check.mjs", "/copy/copy")
  must(/dashboard 501 in 1 tables, backend 1000 in 1 tables/.test(check()), "every row is counted against the copy's note")
  sql("delete from sales.orders where id = 7", "backend", "copies-new"); no = ""; try { check() } catch (e) { no = String(e.stderr) }
  must(/backend: sales.orders/.test(no), "and a row that is missing is noticed")
  const text = docker("run", "--rm", "-v", `${net}-yes:/copy:ro`, image, "cat", "/copy/copy/settings.env")
  writeFileSync(join(folder, "compose.yml"), "services: {a: {image: x, environment: {A: \"${SETTINGS_KEY}\"}}}\n"); writeFileSync(join(folder, ".env"), text + "\n")
  must(JSON.parse(docker("compose", "-f", join(folder, "compose.yml"), "--env-file", join(folder, ".env"), "config", "--format", "json")).services.a.environment.A.replaceAll("$$", () => "$") === odd, "a setting with quotes and dollar signs comes back exactly")
  say("The copies work.")
} catch (error) {
  console.error(error.stderr || error)
  try { console.error(docker("logs", "--tail", "30", "copies-keep")) } catch {}
  process.exitCode = 1
} finally {
  for (const name of made) try { docker("rm", "-f", "-v", name) } catch {}
  for (const v of ["no", "yes", "files"]) try { docker("volume", "rm", `${net}-${v}`) } catch {}
  try { docker("network", "rm", net) } catch {}
}
