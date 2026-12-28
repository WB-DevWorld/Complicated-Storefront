import { execFileSync } from "node:child_process"
import { chmodSync, existsSync, mkdtempSync, readdirSync, readFileSync, utimesSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { expect, test } from "vitest"

// The backup loops of the dashboard, the back end and the newsletter, run for one pass with a stand-in for pg_dump.
const files = [["dashboard", "deploy/dashboard.yml"], ["backend", "deploy/dashboard.yml"], ["newsletter", "deploy/newsletter/compose.yml"]] as const
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000)

function once(name: string, file: string, works: boolean, ages: number[], databases = 1) {
  const dir = mkdtempSync(join(tmpdir(), "backups-")), bin = mkdtempSync(join(tmpdir(), "bin-"))
  for (const age of ages) {
    const at = daysAgo(age), path = join(dir, `${name}-${at.toISOString().replace(/[-:]|\.\d+/g, "")}.dump`)
    writeFileSync(path, "copy"); utimesSync(path, at, at)
  }
  const stand = (command: string, script: string) => { writeFileSync(join(bin, command), `#!/bin/sh\n${script}\n`); chmodSync(join(bin, command), 0o755) }
  stand("pg_dump", works ? 'echo copy > "$3"' : "exit 1"); stand("psql", `echo ${databases}`)
  const loop = readFileSync(file, "utf8").match(new RegExp(`^ {10}name=/backups/${name}-[\\s\\S]*?(?=^ {10}sleep )`, "m"))![0]
  const script = loop.replaceAll("$$", "$").replaceAll("/backups", dir).replaceAll("/tmp/copied", join(bin, "copied")).replaceAll("/copied/", `${bin}/mark-`)
  execFileSync("sh", ["-ec", script], { env: { ...process.env, RELEASE: "this", PATH: `${bin}:${process.env.PATH}` }, stdio: "pipe" })
  const mark = join(bin, `mark-${name}`)
  return { left: readdirSync(dir).filter((f) => f.endsWith(".dump")).length, mark: existsSync(mark) ? readFileSync(mark, "utf8").trim() : "" }
}
const pass = (...a: Parameters<typeof once>) => once(...a).left

test.each(files)("%s: a failed copy deletes nothing, however old the others are", (name, file) => {
  expect(pass(name, file, false, [20, 21, 22, 23, 24, 25, 26, 27, 28, 29])).toBe(10)
})
test.each(files)("%s: a good copy clears old ones, but keeps the newest 7", (name, file) => {
  expect(pass(name, file, true, [20, 21, 22, 23, 24, 25, 26, 27, 28, 29])).toBe(7)
  expect(pass(name, file, true, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 16])).toBe(14)
  expect(pass(name, file, true, [])).toBe(1)
})
test.each(files.slice(0, 2))("%s: says for which release the copy was made, or that it failed", (name, file) => {
  expect(once(name, file, true, []).mark).toBe("this")
  expect(once(name, file, false, []).mark).toBe("failed this")
})
test("a back end whose database was never made doesn't hold a release up", () => {
  expect(once("backend", "deploy/dashboard.yml", false, [], 0)).toEqual({ left: 0, mark: "this" })
})
