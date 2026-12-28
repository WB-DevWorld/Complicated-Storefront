// Loses a whole server and builds it again on another, with the dashboard's real image, database and compose file:
//   node recovery/practise.mjs <dashboard image> <copies image>
// Each server is a container with a Docker of its own, so nothing of the first one can help the second. The copies go through
// a real bucket (SeaweedFS). Everything is made up, and is removed at the end. Needs Docker, and the packages of recovery/copies.
import { execFileSync } from "node:child_process"
import { randomBytes, randomUUID } from "node:crypto"
import { chmodSync, mkdirSync, mkdtempSync, writeFileSync, copyFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { publish } from "../deploy/release.mjs"
import { elsewhere, render } from "../deploy/render.mjs"
import { settingsOf } from "./copies/plan.mjs"

const [dashboard, copies] = process.argv.slice(2)
if (!dashboard || !copies) throw new Error("which images? <dashboard> <copies>")
const { generateIdentity, identityToRecipient } = await import(new URL("./copies/node_modules/age-encryption/dist/index.js", import.meta.url))
const net = "recovery-practice", project = "practice-dashboard", commit = "1".repeat(40), folder = mkdtempSync(join(tmpdir(), "practice-")), made = []
const docker = (...args) => execFileSync("docker", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1e8 }).trim()
const start = (name, ...args) => { made.push(name); return docker("run", "-d", "--name", name, "--network", net, ...args) }
const on = (server, ...args) => docker("exec", "-w", "/work", server, ...args)
const say = (text) => console.log(`${new Date().toISOString().slice(11, 19)} ${text}`)
const must = (ok, text) => { if (!ok) throw new Error(`FAILED: ${text}`); say(`ok: ${text}`) }
const until = async (what, text, tries = 120) => { for (let i = 0; i < tries; i++) { try { if (await what()) return say(`ok: ${text}`) } catch {} await new Promise((r) => setTimeout(r, 1000)) } throw new Error(`FAILED: ${text}`) }

/** An empty server with Docker, the folder `files` as /work, and the images that it would otherwise download. */
async function server(name, files) {
  start(name, "--privileged", "-e", "DOCKER_TLS_CERTDIR=", "-v", `${files}:/work`, "-v", `${join(folder, "images.tar")}:/images.tar:ro`, "docker:29-dind")
  await until(() => on(name, "docker", "info", "--format", "ok") === "ok", `${name}: an empty server with Docker`)
  must(on(name, "docker", "ps", "-aq") === "" && on(name, "docker", "volume", "ls", "-q") === "", `${name}: nothing is on it`)
  on(name, "docker", "load", "-q", "-i", "/images.tar")
}
const at = (name) => {
  const compose = (...args) => on(name, "docker", "compose", "-p", project, "-f", "docker-compose.yml", "--env-file", "settings.env", ...args)
  const inside = (service, ...args) => compose("exec", "-T", service, ...args)
  const web = (path, body) => inside("storefront-dashboard", "node", "-e", `fetch('http://127.0.0.1:3000${path}',{headers:{authorization:'Bearer '+process.env.SETTINGS_KEY,'content-type':'application/json'}${body ? `,method:'POST',body:${JSON.stringify(JSON.stringify(body))}` : ""}}).then(async r=>console.log(r.status+' '+await r.text()))`)
  const sql = (database, text) => inside("database", "psql", "-U", "dashboard", "-d", database, "-Atc", text)
  return { compose, inside, web, sql, counted: () => sql("backend", "select sum(count) from measuring.totals") }
}

try {
  docker("network", "create", net)
  // The dashboard's image says which release it is, as a real one does.
  writeFileSync(join(folder, "Dockerfile"), `FROM ${dashboard}\nENV RELEASE=${commit}\n`); docker("build", "-q", "-t", "recovery-practice:1", folder)
  docker("save", "-o", join(folder, "images.tar"), "recovery-practice:1", copies, "postgres:16-bookworm"); chmodSync(join(folder, "images.tar"), 0o644)
  const s3 = join(folder, "s3.json")
  writeFileSync(s3, JSON.stringify({ identities: [{ name: "server", credentials: [{ accessKey: "server", secretKey: "server-secret" }], actions: ["Write:copies"] }, { name: "owner", credentials: [{ accessKey: "owner", secretKey: "owner-secret" }], actions: ["Read:copies", "List:copies"] }] }))
  chmodSync(folder, 0o755); chmodSync(s3, 0o644)
  start("practice-bucket", "-v", `${s3}:/s3.json:ro`, "chrislusf/seaweedfs", "server", "-s3", "-s3.config=/s3.json", "-dir=/data", "-master.volumeSizeLimitMB=64")
  await until(() => { docker("exec", "practice-bucket", "sh", "-c", "echo 's3.bucket.create -name copies' | weed shell"); return /copies/.test(docker("exec", "practice-bucket", "sh", "-c", "echo s3.bucket.list | weed shell")) }, "a bucket with another provider")
  const bucket = (id) => ({ COPIES_ENDPOINT: "http://practice-bucket:8333", COPIES_BUCKET: "copies", COPIES_REGION: "us-east-1", COPIES_KEY_ID: id, COPIES_KEY: `${id}-secret` })
  const identity = await generateIdentity(), secret = () => randomBytes(32).toString("hex"), odd = `it's $HOME "and" back\\slash ${secret()}`
  const settings = { DATABASE_PASSWORD: secret(), DASHBOARD_SECRET: odd, SETTINGS_KEY: secret(), COMPOSE_PROFILES: "backend,elsewhere", BACKEND_URL: "http://storefront-backend:3300", BACKEND_KEY: secret(), BACKEND_DATABASE_PASSWORD: secret(), COPIES_TO: await identityToRecipient(identity), COPIES_MINUTES: "0.1", ...bucket("server") }
  const file = render("dashboard-staging", publish({}, commit, "recovery-practice:1")).replaceAll(elsewhere, copies)
    // A server's own containers can't look up names of the practice's network.
    .replace("profiles: [elsewhere]", `$&\n    extra_hosts: ["practice-bucket:${docker("inspect", "--format", `{{(index .NetworkSettings.Networks "${net}").IPAddress}}`, "practice-bucket")}"]`)

  const first = join(folder, "first"), second = join(folder, "second"); mkdirSync(first); mkdirSync(second)
  writeFileSync(join(first, "docker-compose.yml"), file); writeFileSync(join(first, "settings.env"), settingsOf(Object.fromEntries(Object.entries(settings).map(([k, v]) => [`KEEP_${k}`, v]))))
  await server("practice-first", first)
  const old = at("practice-first"); on("practice-first", "docker", "network", "create", "dokploy-network"); old.compose("up", "-d")
  await until(() => old.web("/healthz").startsWith("200") && old.counted() !== undefined, "the first server: the dashboard and its back end run")
  const shop = old.sql("dashboard", "select key from shops order by id limit 1")
  await until(() => old.web("/totals", { batch: randomUUID(), totals: [{ shop, day: new Date().toISOString().slice(0, 10), country: null, steps: { visit: 7 }, sources: {}, emptyFor: {} }] }).startsWith("204"), "a day's visits are counted")
  old.sql("dashboard", "update shops set name = 'Changed a moment ago' where id = (select min(id) from shops)")
  const last = (box) => box.compose("logs", "--no-log-prefix", "elsewhere").split("\n").filter((l) => l.startsWith("{")).map((l) => JSON.parse(l))
  const now = new Date().toISOString().replace(/[-:]|\.\d+/g, "")
  await until(() => last(old).some((l) => l.event === "copy_sent" && l.time > now), "a copy left after the last change")
  must(last(old).some((l) => l.proven), "the first copy of the day was restored and counted before it went")
  must(last(old).every((l) => l.event !== "copy_failed" || !/proof/.test(l.reason)), "and no proof failed")
  const before = { published: old.web("/published"), counted: old.counted(), shops: old.sql("dashboard", "select count(*), string_agg(name, ',' order by id) from shops") }
  must(before.published.startsWith("200") && before.counted === "7", "what the shops get from it is noted, to compare")

  docker("rm", "-f", "-v", "practice-first"); say("THE FIRST SERVER IS GONE")
  const lost = Date.now()
  // What the owner has: the compose file from GitHub, the script, a key that may read the bucket, and the private key.
  writeFileSync(join(second, "docker-compose.yml"), file); copyFileSync(new URL("./rebuild.sh", import.meta.url), join(second, "rebuild.sh"))
  writeFileSync(join(second, "key.txt"), `${identity}\n`); writeFileSync(join(second, "bucket.env"), Object.entries(bucket("owner")).map(([k, v]) => `${k}=${v}\n`).join(""))
  await server("practice-second", second)
  console.log(on("practice-second", "sh", "rebuild.sh", "staging/dashboard", "newest", "docker-compose.yml", project).replace(/^/gm, "  "))
  const fresh = at("practice-second")
  must(JSON.parse(fresh.web("/healthz").slice(4)).release === commit, `the same release answers on the new server, ${Math.round((Date.now() - lost) / 1000)} s after the loss (without the time to rent a server and to download)`)
  must(fresh.sql("dashboard", "select count(*), string_agg(name, ',' order by id) from shops") === before.shops, "every shop is there, with the change made a moment before the loss")
  must(fresh.web("/published") === before.published, "the shops get exactly what they got before")
  await until(() => fresh.web("/totals", { batch: randomUUID(), totals: [{ shop, day: new Date().toISOString().slice(0, 10), country: null, steps: { visit: 1 }, sources: {}, emptyFor: {} }] }).startsWith("204") && fresh.counted() === "8", "the back end goes on counting where it was")
  must(fresh.inside("storefront-dashboard", "printenv", "DASHBOARD_SECRET") === odd, "the settings are the same, quotes and dollar signs too")
  must(!fresh.compose("ps", "-a", "--services").includes("elsewhere"), "and it sends no copies until somebody says where")
  let no = ""; on("practice-second", "mv", "copy", "copy-used"); try { on("practice-second", "sh", "rebuild.sh", "staging/dashboard", "newest", "docker-compose.yml", project) } catch (error) { no = String(error.stderr) }
  must(/holds something already/.test(no) && fresh.counted() === "8", "started once more by mistake, it writes over nothing")
  say("The recovery works.")
} catch (error) {
  console.error(error.stderr || error)
  if (error.stdout) console.error(error.stdout)
  for (const name of made.filter((m) => m !== "practice-bucket")) try { console.error(at(name).compose("ps", "-a"), at(name).compose("logs", "--tail", "15")) } catch {}
  process.exitCode = 1
} finally {
  for (const name of made) try { docker("rm", "-f", "-v", name) } catch {}
  try { docker("network", "rm", net) } catch {}
  try { docker("image", "rm", "recovery-practice:1") } catch {}
}
