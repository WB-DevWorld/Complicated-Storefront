// Folders of files that no database holds, such as pictures. Each is one archive in the copy.
import { execFile } from "node:child_process"
import { createHash } from "node:crypto"
import { lstat, readdir } from "node:fs/promises"
import { join } from "node:path"
import { promisify } from "node:util"

const run = promisify(execFile)
/** How large each folder is, and a mark that changes with any name, size or time in it. A file that goes meanwhile is no fault. */
export const lookInto = (folders) => Promise.all(folders.map(async ({ name, path }) => {
  const entries = (await readdir(path, { recursive: true }).catch((error) => { throw new Error(`the folder ${name} can't be read: ${error.code}`) })).sort(), mark = createHash("sha256")
  let bytes = 0
  for (const entry of entries) {
    const it = await lstat(join(path, entry)).catch((error) => { if (error.code !== "ENOENT") throw new Error(`a file in ${name} can't be read: ${error.code}`) })
    // An archive has a line of its own for each file, and fills it up to whole blocks.
    if (it) { mark.update(`${entry}\0${it.size}\0${it.mtimeMs}\0`); bytes += it.size + 1024 }
  }
  return { at: mark.digest("hex"), bytes }
}))

/** Writes the archive, reads it again, and gives back how many files and folders are in it. */
export async function archive(path, file) {
  // 1 says that a file changed or went while it was read. It is in the next copy. Anything above is a fault.
  await run("tar", ["-cf", file, "-C", path, "."], { maxBuffer: 1e7 }).catch((error) => { if (error.code !== 1) throw new Error(`the archive of ${path} failed with ${error.code}`) })
  const { stdout } = await run("tar", ["-tf", file], { maxBuffer: 1e8 }).catch((error) => { throw new Error(`reading the archive of ${path} failed with ${error.code}`) })
  return stdout.split("\n").filter(Boolean).length
}
