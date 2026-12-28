import { createHash } from "node:crypto"
import { mkdir, open, readdir, rm, stat } from "node:fs/promises"
import { join } from "node:path"

/**
 * True only for the first who comes with this. `folder` is shared by all copies of the app: a mark is an empty file named
 * by a fingerprint, and only one can make a file. Without a folder the marks are in memory, which is right for one copy.
 * A folder that can't be written throws, so that nothing counts as used for the first time twice.
 */
const marks = ((globalThis as { __firstUse?: Map<string, number> }).__firstUse ??= new Map())

export async function firstUse(what: string, seconds: number, folder: string | undefined, now = Date.now()): Promise<boolean> {
  const name = createHash("sha256").update(what).digest("hex")
  if (!folder) {
    for (const [k, until] of marks) if (until <= now) marks.delete(k)
    if (marks.has(name)) return false
    marks.set(name, now + seconds * 1000)
    return true
  }
  await mkdir(folder, { recursive: true })
  for (const old of await readdir(folder)) {
    const file = join(folder, old), at = await stat(file).catch(() => null)
    if (at && /^[0-9a-f]{64}$/.test(old) && now - at.mtimeMs > seconds * 1000) await rm(file, { force: true })
  }
  try { await (await open(join(folder, name), "wx")).close(); return true } catch (error) { if ((error as NodeJS.ErrnoException).code === "EEXIST") return false; throw error }
}
