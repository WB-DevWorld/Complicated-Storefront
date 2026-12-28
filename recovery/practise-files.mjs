// Loses a service whose files matter too, and brings it back with rebuild.sh under another name, with its real compose file:
//   node recovery/practise-files.mjs shop <shop image> <copies image>
//   node recovery/practise-files.mjs newsletter <copies image, for Postgres 17>
// recovery/practise.mjs does it for the dashboard, on whole servers. Everything is made up, sends no email, and is removed at
// the end. Needs Docker, and the packages of recovery/copies.
import { execFileSync } from "node:child_process"
import { randomBytes } from "node:crypto"
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { publish } from "../deploy/release.mjs"
import { render, shopsOf } from "../deploy/render.mjs"
import { settingsOf } from "./copies/plan.mjs"

const kind = process.argv[2], copies = process.argv.at(-1), image = process.argv[3]
if (!["shop", "newsletter"].includes(kind) || process.argv.length !== (kind === "shop" ? 5 : 4)) throw new Error("shop <shop image> <copies image>, or newsletter <copies image>")
const { generateIdentity, identityToRecipient } = await import(new URL("./copies/node_modules/age-encryption/dist/index.js", import.meta.url))
const folder = mkdtempSync(join(tmpdir(), "practice-files-")), first = join(folder, "first"), second = join(folder, "second"), store = "practice-files-bucket", neighbour = "practice-files-neighbour", projects = ["practice-files-first", "practice-files-second"]
const run = (cwd, program, ...args) => execFileSync(program, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1e8 }).trim(), docker = (...args) => run(folder, "docker", ...args)
const say = (text) => console.log(`${new Date().toISOString().slice(11, 19)} ${text}`)
const must = (ok, text) => { if (!ok) throw new Error(`FAILED: ${text}`); say(`ok: ${text}`) }
const until = async (what, text, tries = 120) => { for (let i = 0; i < tries; i++) { try { if (await what()) return say(`ok: ${text}`) } catch {} await new Promise((r) => setTimeout(r, 1000)) } throw new Error(`FAILED: ${text}`) }
const compose = (cwd, project, ...args) => run(cwd, "docker", "compose", "-p", project, "-f", "docker-compose.yml", "--env-file", "settings.env", ...args)
const secret = () => randomBytes(24).toString("hex")
let network = false

const kinds = {
  shop: () => {
    // Staging's own shops, one of them sending its order emails itself.
    const shops = shopsOf("staging").map((s, i) => (i ? s : { ...s, orderEmails: s.orderEmails ?? {} })), text = render("staging", publish({}, "1".repeat(40), image), shops)
    const asked = [...text.matchAll(/\$\{([A-Z_]+):\?/g)].map(([, name]) => name), name = "storefront-staging-a", note = "a".repeat(64)
    return { text, name: "staging/shop", service: name, volume: "order-email-marks", settings: { ...Object.fromEntries(asked.map((n) => [n, secret()])), MEDUSA_URL: "https://medusa.invalid", SESSION_SECRET: `it's $HOME "and" ${secret()}` },
      // As the shop's own user writes them: src/order-email/once.ts and owed.ts.
      write: (on) => on(name, "node", "-e", `const f=require('fs');f.writeFileSync('/marks/${note}','sent');f.writeFileSync('/marks/${note}.owed','{"shop":"x"}')`),
      read: (on) => on(name, "node", "-e", `const f=require('fs');f.writeFileSync('/marks/new','');f.rmSync('/marks/new');console.log(f.readdirSync('/marks').sort().map(n=>n+f.readFileSync('/marks/'+n)).join()+process.env.SESSION_SECRET)`) }
  },
  newsletter: () => ({
    text: readFileSync(new URL("../deploy/newsletter/compose.yml", import.meta.url), "utf8"), name: "production/newsletter", service: "app", volume: "uploads", beside: ["setup.sql"],
    settings: { DATABASE_PASSWORD: secret(), ADMIN_USER: "owner", ADMIN_PASSWORD: secret(), NEWSLETTER_HOST: "news.north.test", NEWSLETTER_FROM: "North <news@north.test>", NEWSLETTER_KEY: secret(), SMTP_USER: "test-only", SMTP_PASSWORD: "test-only" },
    write: (on) => { on("app", "sh", "-c", "echo picture > '/listmonk/uploads/a picture.png'"); on("database", "psql", "-U", "newsletter", "-c", "insert into subscribers (uuid, email, name) values (gen_random_uuid(), 'somebody@north.test', 'Somebody')") },
    // The list software itself says who is on it, with the key that the shops use for the lists.
    read: (on) => [on("app", "sh", "-c", "cat '/listmonk/uploads/a picture.png'; test -w /listmonk/uploads && echo writable"), on("database", "psql", "-U", "newsletter", "-Atc", "select string_agg(email, ',' order by id) from subscribers"), on("app", "sh", "-c", `wget -qO- --header "Authorization: token shop:${work.settings.NEWSLETTER_KEY}" http://127.0.0.1:9000/api/lists | grep -o '"name":"[^"]*"'`)].join("\n"),
  }),
}
const work = kinds[kind]()

try {
  try { docker("network", "inspect", "dokploy-network") } catch { docker("network", "create", "dokploy-network"); network = true }
  const s3 = join(folder, "s3.json"), identity = await generateIdentity()
  writeFileSync(s3, JSON.stringify({ identities: [{ name: "server", credentials: [{ accessKey: "server", secretKey: "server-secret" }], actions: ["Write:copies"] }, { name: "owner", credentials: [{ accessKey: "owner", secretKey: "owner-secret" }], actions: ["Read:copies", "List:copies"] }] })); chmodSync(folder, 0o755); chmodSync(s3, 0o644)
  docker("run", "-d", "--name", store, "--network", "dokploy-network", "-p", "127.0.0.1:18334:8333", "-v", `${s3}:/s3.json:ro`, "chrislusf/seaweedfs", "server", "-s3", "-s3.config=/s3.json", "-ip.bind=0.0.0.0", "-dir=/data", "-master.volumeSizeLimitMB=64")
  await until(() => { docker("exec", store, "sh", "-c", "echo 's3.bucket.create -name copies' | weed shell"); return /copies/.test(docker("exec", store, "sh", "-c", "echo s3.bucket.list | weed shell")) }, "a bucket with another provider")
  // The new server fetches from outside every container's network, so it knows the bucket by another address.
  const bucket = (id) => ({ COPIES_ENDPOINT: id === "owner" ? "http://127.0.0.1:18334" : `http://${store}:8333`, COPIES_BUCKET: "copies", COPIES_REGION: "us-east-1", COPIES_KEY_ID: id, COPIES_KEY: `${id}-secret` })
  const env = (settings) => settingsOf(Object.fromEntries(Object.entries(settings).map(([k, v]) => [`KEEP_${k}`, v])))
  const file = work.text.replace(/^(  elsewhere:\n[^]*?image: ).*$/m, `$1${copies}`)
  for (const at of [first, second]) { mkdirSync(at); writeFileSync(join(at, "docker-compose.yml"), file); for (const f of work.beside ?? []) copyFileSync(new URL(`../deploy/${kind}/${f}`, import.meta.url), join(at, f)) }
  const settings = { ...work.settings, COMPOSE_PROFILES: "elsewhere", COPIES_TO: await identityToRecipient(identity), COPIES_MINUTES: "0.1", ...bucket("server") }
  writeFileSync(join(first, "settings.env"), env(settings))
  const old = (...args) => compose(first, projects[0], "exec", "-T", ...args)
  // Another team's container on the shared network, with a name that ours has too.
  docker("run", "-d", "--name", neighbour, "--network", "dokploy-network", "--network-alias", "database", copies, "sleep", "900")
  compose(first, projects[0], "up", "-d")
  // The newsletter's copies run on its own network only, so the bucket comes to them.
  if (kind === "newsletter") docker("network", "connect", `${projects[0]}_default`, store)
  await until(() => docker("inspect", "-f", "{{.State.Health.Status}}", compose(first, projects[0], "ps", "-q", work.service)) === "healthy", `the ${kind} runs`)
  work.write(old)
  const before = work.read(old), now = new Date().toISOString().replace(/[-:]|\.\d+/g, "")
  const log = () => compose(first, projects[0], "logs", "--no-log-prefix", "elsewhere").split("\n").filter((l) => l.startsWith("{")).map((l) => JSON.parse(l))
  await until(() => log().some((l) => l.event === "copy_sent" && l.time > now), "a copy left after the last change", 60)
  must(!log().slice(log().findIndex((l) => l.event === "copy_sent")).some((l) => l.event === "copy_failed"), "and since the first good one none failed")

  if (kind === "newsletter") docker("network", "disconnect", `${projects[0]}_default`, store)
  compose(first, projects[0], "--profile", "elsewhere", "down", "-v")
  must(!docker("volume", "ls", "-q").split("\n").some((v) => v.startsWith(`${projects[0]}_`)), "the service and all its volumes are gone")
  copyFileSync(new URL("./rebuild.sh", import.meta.url), join(second, "rebuild.sh"))
  writeFileSync(join(second, "bucket.env"), Object.entries(bucket("owner")).map(([k, v]) => `${k}=${v}\n`).join("")); writeFileSync(join(second, "key.txt"), `${identity}\n`)
  console.log(run(second, "sh", "rebuild.sh", work.name, "newest", "docker-compose.yml", projects[1]).replace(/^/gm, "  "))
  const back = (...args) => compose(second, projects[1], "exec", "-T", ...args)
  must(work.read(back) === before, "everything is back: the files, readable and writable for the service, and its settings")
  must(!compose(second, projects[1], "ps", "--services").split("\n").includes("elsewhere"), "and the new one sends no copies by itself")
  let no = ""; run(second, "mv", "copy", "copy-used"); try { run(second, "sh", "rebuild.sh", work.name, "newest", "docker-compose.yml", projects[1]) } catch (error) { no = String(error.stderr) }
  must(/STOP/.test(no) && work.read(back) === before, "a second time it stops, and changes nothing")
} catch (error) {
  console.error(error.stdout || "", error.stderr || error)
  for (const [at, project] of [[first, projects[0]], [second, projects[1]]]) try { console.error(compose(at, project, "logs", "--tail", "20")) } catch {}
  process.exitCode = 1
} finally {
  for (const name of [store, neighbour]) try { docker("rm", "-f", "-v", name) } catch {}
  for (const [at, project] of [[first, projects[0]], [second, projects[1]]]) try { compose(at, project, "--profile", "elsewhere", "down", "-v") } catch {}
  if (network) try { docker("network", "rm", "dokploy-network") } catch {}
}
