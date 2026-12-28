// A bucket at any provider that speaks S3. It can put, read and list. It can't delete: old copies go by the bucket's own rules,
// so nobody who breaks into a server can remove them from here.
import { createHash } from "node:crypto"
import { createReadStream, openAsBlob } from "node:fs"
import { stat } from "node:fs/promises"
import { pipeline } from "node:stream/promises"
import { AwsClient } from "aws4fetch"

/** One upload can't be larger at the providers. Long before that, copy in another way: docs/operations/RECOVERY.md. */
export const LARGEST = 5e9
const text = (value) => value.replace(/&(lt|gt|quot|apos|amp|#(\d+)|#x([0-9a-f]+));/gi, (_, name, ten, hex) => (ten ? String.fromCodePoint(Number(ten)) : hex ? String.fromCodePoint(parseInt(hex, 16)) : { lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" }[name.toLowerCase()]))

export function bucket({ endpoint, name, region, id, key }) {
  if (!/^https?:\/\/[^/]+$/.test(endpoint)) throw new Error("COPIES_ENDPOINT is an https address without a path")
  if (!/^https:/.test(endpoint) && !/^http:\/\/(127\.0\.0\.1|localhost|[a-z0-9-]+)(:\d+)?$/.test(endpoint)) throw new Error("COPIES_ENDPOINT must be https")
  const client = new AwsClient({ accessKeyId: id, secretAccessKey: key, region, service: "s3", retries: 0 })
  const ask = async (path, init = {}, patience = 60_000) => {
    const signed = await client.sign(`${endpoint}/${name}${path}`, init)
    // The body is given again: a signed request would read the whole file into memory.
    const answer = await fetch(signed.url, { method: signed.method, headers: signed.headers, body: init.body, redirect: "error", signal: AbortSignal.timeout(patience) })
    if (!answer.ok) throw new Error(`the bucket answered ${answer.status} ${(await answer.text()).match(/<Code>([^<]*)/)?.[1] ?? ""}`.trim())
    return answer
  }
  const at = (path) => `/${path.split("/").map(encodeURIComponent).join("/")}`
  return {
    /** Sends a file. The provider compares both fingerprints and refuses what arrived differently. */
    async put(path, file) {
      const { size } = await stat(file), sha = createHash("sha256"), md5 = createHash("md5")
      if (size > LARGEST) throw new Error("a copy is too large for one upload")
      await pipeline(createReadStream(file), async function* (parts) { for await (const part of parts) { sha.update(part); md5.update(part) } }, async (rest) => { for await (const _ of rest); })
      const print = md5.digest(), headers = { "content-type": "application/octet-stream", "content-md5": print.toString("base64"), "x-amz-content-sha256": sha.digest("hex") }
      const answer = await ask(at(path), { method: "PUT", headers, body: await openAsBlob(file) }, 60_000 + Math.round(size / 100))
      const said = answer.headers.get("etag")?.replaceAll('"', "")
      // Some providers lock files with a key of their own, and their mark is then no fingerprint.
      if (said && /^[0-9a-f]{32}$/.test(said) && said !== print.toString("hex") && !answer.headers.get("x-amz-server-side-encryption")) throw new Error("the bucket kept something else than was sent")
      return size
    },
    get: async (path) => (await ask(at(path), {}, 3600_000)).body,
    /** Every path below this one, oldest first where names begin with a time. */
    async list(prefix) {
      const found = []
      for (let next = ""; ;) {
        const xml = await (await ask(`?list-type=2&prefix=${encodeURIComponent(prefix)}${next && `&continuation-token=${encodeURIComponent(next)}`}`)).text()
        found.push(...[...xml.matchAll(/<Key>([^<]*)<\/Key>/g)].map((m) => text(m[1])))
        next = /<IsTruncated>true/.test(xml) ? text(xml.match(/<NextContinuationToken>([^<]*)/)?.[1] ?? "") : ""
        if (!next) return found.sort()
      }
    },
  }
}
export const fromEnvironment = (env = process.env) => {
  const wanted = { endpoint: "COPIES_ENDPOINT", name: "COPIES_BUCKET", region: "COPIES_REGION", id: "COPIES_KEY_ID", key: "COPIES_KEY" }
  const missing = Object.values(wanted).filter((name) => !env[name])
  if (missing.length) throw new Error(`Set ${missing.join(", ")}`)
  return bucket(Object.fromEntries(Object.entries(wanted).map(([k, name]) => [k, env[name]])))
}
